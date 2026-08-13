const { assumeRole, credentials, signRequest } = require("./aws-cost-explorer");

const defaultAuditRegions = ["us-east-1", "us-east-2", "us-west-2", "ap-south-1", "ap-south-2", "ap-southeast-1", "ap-southeast-2", "eu-west-1", "eu-central-1"];

function numberValue(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function uniqueValues(values) {
  return Array.from(new Set(values.map((value) => String(value || "").trim()).filter(Boolean)));
}

function configuredAuditRegions(region) {
  if (region) return [region];
  const envRegions = String(process.env.AWS_RESOURCE_AUDIT_REGIONS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const primaryRegion = process.env.AWS_RESOURCE_AUDIT_REGION || process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "";
  return uniqueValues([...envRegions, primaryRegion, ...defaultAuditRegions]);
}

function xmlTag(xml, tagName) {
  const match = String(xml || "").match(new RegExp(`<${tagName}>([\\s\\S]*?)</${tagName}>`));
  return match ? match[1] : "";
}

function xmlChildren(xml, parentTag) {
  const parent = xmlTag(xml, parentTag);
  const children = [];
  const tokenPattern = /<\/?item>/g;
  let depth = 0;
  let start = -1;
  let token;

  while ((token = tokenPattern.exec(parent))) {
    if (token[0] === "<item>") {
      if (depth === 0) start = tokenPattern.lastIndex;
      depth += 1;
    } else {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        children.push(parent.slice(start, token.index));
        start = -1;
      }
    }
  }

  return children;
}

function xmlTags(xml, tagName) {
  return Array.from(String(xml || "").matchAll(new RegExp(`<${tagName}>([\\s\\S]*?)</${tagName}>`, "g"))).map((match) => match[1]);
}

function xmlNamedChildren(xml, parentTag, childTag) {
  return xmlTags(xmlTag(xml, parentTag), childTag);
}

async function awsJsonRequest({ target, service, host, region, payload, requestCredentials }) {
  const body = JSON.stringify(payload || {});
  const signed = signRequest({
    body,
    ...requestCredentials,
    region,
    service,
    host,
    contentType: "application/x-amz-json-1.1",
    extraHeaders: {
      "x-amz-target": target,
    },
  });

  const response = await fetch(signed.endpoint, {
    method: "POST",
    headers: signed.headers,
    body,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};

  if (!response.ok) {
    throw new Error(data.message || data.Message || text || `${service} request failed.`);
  }

  return data;
}

async function awsQueryRequest({ service, host, region, params, requestCredentials }) {
  const body = new URLSearchParams(params).toString();
  const signed = signRequest({
    body,
    ...requestCredentials,
    region,
    service,
    host,
    contentType: "application/x-www-form-urlencoded; charset=utf-8",
  });

  const response = await fetch(signed.endpoint, {
    method: "POST",
    headers: signed.headers,
    body,
  });
  const text = await response.text();

  if (!response.ok) {
    throw new Error(xmlTag(text, "Message") || text || `${service} request failed.`);
  }

  return text;
}

function instanceName(instanceXml) {
  const tags = xmlChildren(instanceXml, "tagSet");
  const nameTag = tags.find((tag) => xmlTag(tag, "key") === "Name");
  return nameTag ? xmlTag(nameTag, "value") : "";
}

function parseInstances(xml) {
  return xmlChildren(xml, "reservationSet").flatMap((reservation) =>
    xmlChildren(reservation, "instancesSet").map((instance) => ({
      id: xmlTag(instance, "instanceId"),
      name: instanceName(instance),
      type: xmlTag(instance, "instanceType"),
      state: xmlTag(xmlTag(instance, "instanceState"), "name") || xmlTag(instance, "name"),
      launchTime: xmlTag(instance, "launchTime"),
      availabilityZone: xmlTag(xmlTag(instance, "placement"), "availabilityZone"),
    }))
  );
}

function parseUnattachedVolumes(xml) {
  return xmlChildren(xml, "volumeSet").map((volume) => ({
    id: xmlTag(volume, "volumeId"),
    size: numberValue(xmlTag(volume, "size")),
    type: xmlTag(volume, "volumeType"),
    state: xmlTag(volume, "status"),
    availabilityZone: xmlTag(volume, "availabilityZone"),
    createTime: xmlTag(volume, "createTime"),
  }));
}

function parseNatGateways(xml) {
  return xmlChildren(xml, "natGatewaySet").map((gateway) => ({
    id: xmlTag(gateway, "natGatewayId"),
    state: xmlTag(gateway, "state"),
    subnetId: xmlTag(gateway, "subnetId"),
    vpcId: xmlTag(gateway, "vpcId"),
    createTime: xmlTag(gateway, "createTime"),
  }));
}

function parseUnassociatedAddresses(xml) {
  return xmlChildren(xml, "addressesSet")
    .map((address) => ({
      allocationId: xmlTag(address, "allocationId"),
      publicIp: xmlTag(address, "publicIp"),
      associationId: xmlTag(address, "associationId"),
      domain: xmlTag(address, "domain"),
    }))
    .filter((address) => !address.associationId);
}

function daysSince(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Math.max(0, Math.floor((Date.now() - date.getTime()) / 86_400_000));
}

async function describeInstancesByState({ requestCredentials, region, states }) {
  const params = {
    Action: "DescribeInstances",
    Version: "2016-11-15",
  };
  states.forEach((state, index) => {
    params[`Filter.1.Value.${index + 1}`] = state;
  });
  params["Filter.1.Name"] = "instance-state-name";

  const xml = await awsQueryRequest({
    service: "ec2",
    host: `ec2.${region}.amazonaws.com`,
    region,
    requestCredentials,
    params,
  });

  return parseInstances(xml);
}

async function describeRunningInstances({ requestCredentials, region }) {
  return describeInstancesByState({ requestCredentials, region, states: ["running"] });
}

async function describeStoppedInstances({ requestCredentials, region }) {
  return describeInstancesByState({ requestCredentials, region, states: ["stopped", "stopping"] });
}

async function describeUnattachedVolumes({ requestCredentials, region }) {
  const xml = await awsQueryRequest({
    service: "ec2",
    host: `ec2.${region}.amazonaws.com`,
    region,
    requestCredentials,
    params: {
      Action: "DescribeVolumes",
      Version: "2016-11-15",
      "Filter.1.Name": "status",
      "Filter.1.Value.1": "available",
    },
  });

  return parseUnattachedVolumes(xml);
}

async function describeNatGateways({ requestCredentials, region }) {
  const xml = await awsQueryRequest({
    service: "ec2",
    host: `ec2.${region}.amazonaws.com`,
    region,
    requestCredentials,
    params: {
      Action: "DescribeNatGateways",
      Version: "2016-11-15",
      "Filter.1.Name": "state",
      "Filter.1.Value.1": "available",
    },
  });

  return parseNatGateways(xml);
}

async function describeUnassociatedAddresses({ requestCredentials, region }) {
  const xml = await awsQueryRequest({
    service: "ec2",
    host: `ec2.${region}.amazonaws.com`,
    region,
    requestCredentials,
    params: {
      Action: "DescribeAddresses",
      Version: "2016-11-15",
    },
  });

  return parseUnassociatedAddresses(xml);
}

async function instanceCpuAverages({ requestCredentials, region, instances }) {
  if (!instances.length) return new Map();

  const end = new Date();
  const start = new Date(end.getTime() - 14 * 86_400_000);
  const metricDataQueries = instances.slice(0, 40).map((instance, index) => ({
    Id: `cpu${index}`,
    MetricStat: {
      Metric: {
        Namespace: "AWS/EC2",
        MetricName: "CPUUtilization",
        Dimensions: [{ Name: "InstanceId", Value: instance.id }],
      },
      Period: 86_400,
      Stat: "Average",
    },
    ReturnData: true,
  }));

  const data = await awsJsonRequest({
    service: "monitoring",
    host: `monitoring.${region}.amazonaws.com`,
    region,
    requestCredentials,
    target: "GraniteServiceVersion20100801.GetMetricData",
    payload: {
      StartTime: start.toISOString(),
      EndTime: end.toISOString(),
      MetricDataQueries: metricDataQueries,
    },
  });

  return new Map(
    (data.MetricDataResults || []).map((result, index) => {
      const values = result.Values || [];
      const average = values.length ? values.reduce((sum, value) => sum + numberValue(value), 0) / values.length : null;
      return [instances[index]?.id, average === null ? null : Number(average.toFixed(2))];
    })
  );
}

async function listAllEcsClusters({ requestCredentials, region }) {
  const clusterArns = [];
  let nextToken;

  do {
    const data = await awsJsonRequest({
      service: "ecs",
      host: `ecs.${region}.amazonaws.com`,
      region,
      requestCredentials,
      target: "AmazonEC2ContainerServiceV20141113.ListClusters",
      payload: nextToken ? { nextToken } : {},
    });
    clusterArns.push(...(data.clusterArns || []));
    nextToken = data.nextToken;
  } while (nextToken);

  return clusterArns;
}

async function listAllEcsServices({ requestCredentials, region, cluster }) {
  const serviceArns = [];
  let nextToken;

  do {
    const data = await awsJsonRequest({
      service: "ecs",
      host: `ecs.${region}.amazonaws.com`,
      region,
      requestCredentials,
      target: "AmazonEC2ContainerServiceV20141113.ListServices",
      payload: {
        cluster,
        ...(nextToken ? { nextToken } : {}),
      },
    });
    serviceArns.push(...(data.serviceArns || []));
    nextToken = data.nextToken;
  } while (nextToken);

  return serviceArns;
}

async function describeEcsServices({ requestCredentials, region }) {
  const clusterArns = await listAllEcsClusters({ requestCredentials, region });
  const services = [];

  for (const cluster of clusterArns.slice(0, 25)) {
    const serviceArns = await listAllEcsServices({ requestCredentials, region, cluster });
    for (let index = 0; index < serviceArns.length; index += 10) {
      const batch = serviceArns.slice(index, index + 10);
      if (!batch.length) continue;
      const data = await awsJsonRequest({
        service: "ecs",
        host: `ecs.${region}.amazonaws.com`,
        region,
        requestCredentials,
        target: "AmazonEC2ContainerServiceV20141113.DescribeServices",
        payload: {
          cluster,
          services: batch,
        },
      });
      services.push(
        ...(data.services || []).map((service) => ({
          clusterArn: cluster,
          serviceArn: service.serviceArn,
          serviceName: service.serviceName,
          status: service.status,
          desiredCount: numberValue(service.desiredCount),
          runningCount: numberValue(service.runningCount),
          pendingCount: numberValue(service.pendingCount),
          launchType: service.launchType || "",
        }))
      );
    }
  }

  return services;
}

async function describeCodeBuildProjects({ requestCredentials, region }) {
  const projects = [];
  let nextToken;

  do {
    const data = await awsJsonRequest({
      service: "codebuild",
      host: `codebuild.${region}.amazonaws.com`,
      region,
      requestCredentials,
      target: "CodeBuild_20161006.ListProjects",
      payload: nextToken ? { nextToken } : {},
    });
    projects.push(...(data.projects || []));
    nextToken = data.nextToken;
  } while (nextToken);

  return projects;
}

async function describeLogGroups({ requestCredentials, region }) {
  const logGroups = [];
  let nextToken;

  do {
    const data = await awsJsonRequest({
      service: "logs",
      host: `logs.${region}.amazonaws.com`,
      region,
      requestCredentials,
      target: "Logs_20140328.DescribeLogGroups",
      payload: {
        limit: 50,
        ...(nextToken ? { nextToken } : {}),
      },
    });
    logGroups.push(...(data.logGroups || []));
    nextToken = data.nextToken;
  } while (nextToken && logGroups.length < 500);

  return logGroups;
}

async function describeLoadBalancers({ requestCredentials, region }) {
  const xml = await awsQueryRequest({
    service: "elasticloadbalancing",
    host: `elasticloadbalancing.${region}.amazonaws.com`,
    region,
    requestCredentials,
    params: {
      Action: "DescribeLoadBalancers",
      Version: "2015-12-01",
    },
  });

  return xmlNamedChildren(xml, "LoadBalancers", "member").map((loadBalancer) => ({
    name: xmlTag(loadBalancer, "LoadBalancerName"),
    type: xmlTag(loadBalancer, "Type"),
    scheme: xmlTag(loadBalancer, "Scheme"),
    state: xmlTag(xmlTag(loadBalancer, "State"), "Code"),
  }));
}

async function describeRdsInstances({ requestCredentials, region }) {
  const xml = await awsQueryRequest({
    service: "rds",
    host: `rds.${region}.amazonaws.com`,
    region,
    requestCredentials,
    params: {
      Action: "DescribeDBInstances",
      Version: "2014-10-31",
    },
  });

  return xmlTags(xml, "DBInstance").map((database) => ({
    id: xmlTag(database, "DBInstanceIdentifier"),
    class: xmlTag(database, "DBInstanceClass"),
    engine: xmlTag(database, "Engine"),
    status: xmlTag(database, "DBInstanceStatus"),
  }));
}

function instanceFindings(instances, cpuAverages) {
  return instances.map((instance) => {
    const cpu = cpuAverages.get(instance.id);
    const age = daysSince(instance.launchTime);
    const resourceName = `${instance.name ? `${instance.name} (${instance.id})` : instance.id}${instance.region ? ` in ${instance.region}` : ""}`;

    if (cpu !== null && cpu !== undefined && cpu < 5) {
      return {
        service: "EC2",
        resource: resourceName,
        problem: "Running EC2 instance with very low CPU",
        evidence: `Average CPU is ${cpu}% over the last 14 days. Instance type: ${instance.type}.`,
        recommendation: "Stop, schedule, or downsize this instance after confirming owner and traffic.",
        owner: "DevOps",
        priority: "High",
      };
    }

    return {
      service: "EC2",
      resource: resourceName,
      problem: "Running EC2 instance needs ownership review",
      evidence: `Instance is running${age === null ? "" : ` for about ${age} days`}. Instance type: ${instance.type}.`,
      recommendation: "Confirm this instance is still required and add shutdown scheduling for non-production workloads.",
      owner: "DevOps",
      priority: "Medium",
    };
  });
}

function stoppedInstanceFindings(instances) {
  return instances.map((instance) => ({
    service: "EC2",
    resource: `${instance.name ? `${instance.name} (${instance.id})` : instance.id}${instance.region ? ` in ${instance.region}` : ""}`,
    problem: "Stopped EC2 instance needs deletion review",
    evidence: `Instance is ${instance.state || "stopped"}${instance.type ? ` with type ${instance.type}` : ""}. Stopped EC2 does not bill for compute, but attached EBS volumes and Elastic IPs can still create cost.`,
    recommendation: "Confirm the instance is no longer needed, snapshot required data, then terminate it and delete unattached storage.",
    owner: "DevOps with project owner",
    priority: "Medium",
  }));
}

function volumeFindings(volumes) {
  return volumes.map((volume) => ({
    service: "EBS",
    resource: volume.id,
    problem: "Unattached EBS volume",
    evidence: `${volume.size} GB ${volume.type || "EBS"} volume is available/unattached in ${volume.availabilityZone || volume.region || "checked region"}.`,
    recommendation: "Snapshot if required, then delete the unattached volume to stop storage cost.",
    owner: "DevOps",
    priority: volume.size >= 100 ? "High" : "Medium",
  }));
}

function ecsFindings(services) {
  return services
    .filter((service) => service.desiredCount > 0 || service.runningCount > 0 || service.pendingCount > 0)
    .map((service) => {
      const hasMismatch = service.desiredCount > service.runningCount;
      return {
        service: "ECS",
        resource: service.serviceName || service.serviceArn,
        problem: hasMismatch ? "ECS service desired count is higher than running count" : "ECS service is running tasks",
        evidence: `Desired: ${service.desiredCount}, running: ${service.runningCount}, pending: ${service.pendingCount}.`,
        recommendation: hasMismatch
          ? "Check failed deployments, unhealthy tasks, and whether this service should still be scaled above zero."
          : "Review service traffic and autoscaling settings; scale down idle non-production services.",
        owner: "DevOps with developers",
        priority: hasMismatch ? "High" : "Medium",
      };
    });
}

function natGatewayFindings(natGateways) {
  return natGateways.map((gateway) => ({
    service: "VPC/NAT Gateway",
    resource: gateway.id,
    problem: "NAT gateway is running",
    evidence: `NAT gateway is available in subnet ${gateway.subnetId || "unknown"}${gateway.vpcId ? ` for VPC ${gateway.vpcId}` : ""}.`,
    recommendation: "Confirm the NAT gateway still serves active private workloads; remove unused gateways and reduce cross-AZ egress where safe.",
    owner: "DevOps with backend team",
    priority: "Medium",
  }));
}

function addressFindings(addresses) {
  return addresses.map((address) => ({
    service: "Elastic IP",
    resource: address.allocationId || address.publicIp,
    problem: "Unassociated Elastic IP",
    evidence: `${address.publicIp || "Elastic IP"} is allocated but not associated with a running resource.`,
    recommendation: "Release unassociated Elastic IP addresses that are not reserved for a planned cutover.",
    owner: "DevOps",
    priority: "Medium",
  }));
}

function serviceSummaries({ instances, stoppedInstances, cpuAverages, volumes, ecsServices, codeBuildProjects, logGroups, loadBalancers, rdsInstances, natGateways, addresses }) {
  const lowCpuInstances = instances.filter((instance) => {
    const cpu = cpuAverages.get(instance.id);
    return cpu !== null && cpu !== undefined && cpu < 5;
  });
  const activeEcsServices = ecsServices.filter((service) => service.desiredCount > 0 || service.runningCount > 0 || service.pendingCount > 0);
  const logGroupsWithoutRetention = logGroups.filter((group) => !group.retentionInDays);
  const activeDatabases = rdsInstances.filter((database) => String(database.status).toLowerCase() === "available");
  const networkFindings = natGateways.length + addresses.length;

  return [
    {
      serviceKey: "ec2",
      service: "EC2",
      liveResources: `${instances.length} running, ${stoppedInstances.length} stopped instance${instances.length + stoppedInstances.length === 1 ? "" : "s"}`,
      status: lowCpuInstances.length ? `${lowCpuInstances.length} low CPU instance${lowCpuInstances.length === 1 ? "" : "s"}` : instances.length ? "Running resources found" : "No running EC2 found",
      evidence: lowCpuInstances.length
        ? `${lowCpuInstances.map((instance) => instance.id).slice(0, 3).join(", ")} average CPU below 5% over 14 days.`
        : instances.length
          ? `${instances.length} EC2 instance${instances.length === 1 ? "" : "s"} currently running across ${uniqueValues(instances.map((instance) => instance.region)).join(", ")}.`
          : stoppedInstances.length
            ? `${stoppedInstances.length} stopped EC2 instance${stoppedInstances.length === 1 ? "" : "s"} found. Stopped instances do not bill for compute, but attached EBS/storage may still cost.`
            : "No running or stopped EC2 instances returned by DescribeInstances in checked regions.",
      recommendation: lowCpuInstances.length
        ? "Stop, schedule, or downsize low-CPU instances after owner approval."
        : instances.length
          ? "Confirm running instances are still needed and schedule non-production shutdown."
          : stoppedInstances.length
            ? "Confirm stopped instances are not needed, then delete them and clean attached storage after backup approval."
            : "No EC2 action found from live APIs.",
      owner: "DevOps",
      priority: lowCpuInstances.length ? "High" : instances.length ? "Medium" : "Low",
    },
    {
      serviceKey: "ebs",
      service: "EBS",
      liveResources: `${volumes.length} unattached volume${volumes.length === 1 ? "" : "s"}`,
      status: volumes.length ? "Delete candidate found" : "No unattached EBS found",
      evidence: volumes.length
        ? `${volumes.reduce((sum, volume) => sum + numberValue(volume.size), 0)} GB unattached storage found.`
        : "No available/unattached volumes returned by DescribeVolumes.",
      recommendation: "Snapshot if required, then delete unattached volumes.",
      owner: "DevOps",
      priority: volumes.some((volume) => volume.size >= 100) ? "High" : volumes.length ? "Medium" : "Low",
    },
    {
      serviceKey: "ecs",
      service: "ECS",
      liveResources: `${activeEcsServices.length} active service${activeEcsServices.length === 1 ? "" : "s"}`,
      status: activeEcsServices.length ? "Running services found" : "No active ECS services found",
      evidence: activeEcsServices.length
        ? activeEcsServices
            .slice(0, 3)
            .map((service) => `${service.serviceName}: desired ${service.desiredCount}, running ${service.runningCount}`)
            .join(" | ")
        : "No ECS services with desired/running/pending tasks returned.",
      recommendation: "Scale down idle services, fix desired/running mismatches, and review autoscaling.",
      owner: "DevOps with developers",
      priority: activeEcsServices.some((service) => service.desiredCount > service.runningCount) ? "High" : activeEcsServices.length ? "Medium" : "Low",
    },
    {
      serviceKey: "codebuild",
      service: "CodeBuild",
      liveResources: `${codeBuildProjects.length} build project${codeBuildProjects.length === 1 ? "" : "s"}`,
      status: codeBuildProjects.length ? "Build projects found" : "No CodeBuild projects found",
      evidence: codeBuildProjects.length
        ? `Projects: ${codeBuildProjects
            .slice(0, 5)
            .map((project) => `${project.name || project}${project.region ? ` (${project.region})` : ""}`)
            .join(", ")}${codeBuildProjects.length > 5 ? "..." : ""}`
        : "No projects returned by ListProjects.",
      recommendation: "Disable unused build projects, reduce unnecessary CI triggers, and fix repeated failed builds.",
      owner: "DevOps",
      priority: codeBuildProjects.length ? "Medium" : "Low",
    },
    {
      serviceKey: "cloudwatch",
      service: "CloudWatch Logs",
      liveResources: `${logGroups.length} log group${logGroups.length === 1 ? "" : "s"}`,
      status: logGroupsWithoutRetention.length ? `${logGroupsWithoutRetention.length} without retention` : logGroups.length ? "Retention configured or not checked" : "No log groups found",
      evidence: logGroupsWithoutRetention.length
        ? `${logGroupsWithoutRetention.slice(0, 5).map((group) => group.logGroupName).join(", ")}${logGroupsWithoutRetention.length > 5 ? "..." : ""}`
        : logGroups.length
          ? `${logGroups.length} log group${logGroups.length === 1 ? "" : "s"} returned by DescribeLogGroups.`
          : "No log groups returned by DescribeLogGroups.",
      recommendation: "Set retention for non-production logs and reduce noisy application logs.",
      owner: "DevOps with developers",
      priority: logGroupsWithoutRetention.length ? "High" : logGroups.length ? "Medium" : "Low",
    },
    {
      serviceKey: "loadbalancer",
      service: "Load Balancers",
      liveResources: `${loadBalancers.length} load balancer${loadBalancers.length === 1 ? "" : "s"}`,
      status: loadBalancers.length ? "Load balancers found" : "No load balancers found",
      evidence: loadBalancers.length
        ? loadBalancers.slice(0, 5).map((loadBalancer) => `${loadBalancer.name} (${loadBalancer.state || "unknown"})`).join(", ")
        : "No load balancers returned by DescribeLoadBalancers.",
      recommendation: "Delete unused load balancers and consolidate low-traffic non-production ingress where safe.",
      owner: "DevOps",
      priority: loadBalancers.length ? "Medium" : "Low",
    },
    {
      serviceKey: "network",
      service: "VPC / network",
      liveResources: `${natGateways.length} NAT gateway${natGateways.length === 1 ? "" : "s"}, ${addresses.length} unused Elastic IP${addresses.length === 1 ? "" : "s"}`,
      status: networkFindings ? "Network cost driver found" : "No NAT/EIP issue found",
      evidence: networkFindings
        ? [
            natGateways.length ? `${natGateways.length} available NAT gateway${natGateways.length === 1 ? "" : "s"}` : "",
            addresses.length ? `${addresses.length} unassociated Elastic IP${addresses.length === 1 ? "" : "s"}` : "",
          ]
            .filter(Boolean)
            .join("; ")
        : "No available NAT gateways or unassociated Elastic IPs returned by EC2 APIs.",
      recommendation: "Remove unused NAT gateways and release unassociated Elastic IPs after owner confirmation.",
      owner: "DevOps with backend team",
      priority: networkFindings ? "Medium" : "Low",
    },
    {
      serviceKey: "rds",
      service: "RDS",
      liveResources: `${activeDatabases.length} available database${activeDatabases.length === 1 ? "" : "s"}`,
      status: activeDatabases.length ? "Databases running" : "No available RDS databases found",
      evidence: activeDatabases.length
        ? activeDatabases.slice(0, 5).map((database) => `${database.id} (${database.class}, ${database.engine})`).join(", ")
        : "No available DB instances returned by DescribeDBInstances.",
      recommendation: "Right-size database class, remove idle replicas, and trim backup retention where policy allows.",
      owner: "DevOps with database owner",
      priority: activeDatabases.length ? "Medium" : "Low",
    },
  ];
}

async function auditSingleRegion({ requestCredentials, region }) {
  const errors = [];
  let instances = [];
  let stoppedInstances = [];
  let volumes = [];
  let ecsServices = [];
  let codeBuildProjects = [];
  let logGroups = [];
  let loadBalancers = [];
  let rdsInstances = [];
  let natGateways = [];
  let addresses = [];
  let cpuAverages = new Map();

  try {
    instances = (await describeRunningInstances({ requestCredentials, region })).map((resource) => ({ ...resource, region }));
    cpuAverages = await instanceCpuAverages({ requestCredentials, region, instances });
  } catch (error) {
    errors.push(`${region} EC2/CPU audit failed: ${error.message}`);
  }

  try {
    stoppedInstances = (await describeStoppedInstances({ requestCredentials, region })).map((resource) => ({ ...resource, region }));
  } catch (error) {
    errors.push(`${region} stopped EC2 audit failed: ${error.message}`);
  }

  try {
    volumes = (await describeUnattachedVolumes({ requestCredentials, region })).map((resource) => ({ ...resource, region }));
  } catch (error) {
    errors.push(`${region} EBS audit failed: ${error.message}`);
  }

  try {
    ecsServices = (await describeEcsServices({ requestCredentials, region })).map((resource) => ({ ...resource, region }));
  } catch (error) {
    errors.push(`${region} ECS audit failed: ${error.message}`);
  }

  try {
    codeBuildProjects = (await describeCodeBuildProjects({ requestCredentials, region })).map((project) => ({ name: project, region }));
  } catch (error) {
    errors.push(`${region} CodeBuild audit failed: ${error.message}`);
  }

  try {
    logGroups = (await describeLogGroups({ requestCredentials, region })).map((resource) => ({ ...resource, region }));
  } catch (error) {
    errors.push(`${region} CloudWatch Logs audit failed: ${error.message}`);
  }

  try {
    loadBalancers = (await describeLoadBalancers({ requestCredentials, region })).map((resource) => ({ ...resource, region }));
  } catch (error) {
    errors.push(`${region} Load balancer audit failed: ${error.message}`);
  }

  try {
    rdsInstances = (await describeRdsInstances({ requestCredentials, region })).map((resource) => ({ ...resource, region }));
  } catch (error) {
    errors.push(`${region} RDS audit failed: ${error.message}`);
  }

  try {
    natGateways = (await describeNatGateways({ requestCredentials, region })).map((resource) => ({ ...resource, region }));
  } catch (error) {
    errors.push(`${region} NAT gateway audit failed: ${error.message}`);
  }

  try {
    addresses = (await describeUnassociatedAddresses({ requestCredentials, region })).map((resource) => ({ ...resource, region }));
  } catch (error) {
    errors.push(`${region} Elastic IP audit failed: ${error.message}`);
  }

  return {
    region,
    errors,
    instances,
    stoppedInstances,
    volumes,
    ecsServices,
    codeBuildProjects,
    logGroups,
    loadBalancers,
    rdsInstances,
    natGateways,
    addresses,
    cpuAverages,
  };
}

async function runAwsResourceAudit({ roleArn, oidcToken, region } = {}) {
  const auditRegions = configuredAuditRegions(region);
  const baseCredentials = await credentials({ oidcToken });
  const requestCredentials = await assumeRole(roleArn, baseCredentials);
  const regionResults = await Promise.all(auditRegions.map((auditRegion) => auditSingleRegion({ requestCredentials, region: auditRegion })));
  const errors = regionResults.flatMap((result) => result.errors);
  const instances = regionResults.flatMap((result) => result.instances);
  const stoppedInstances = regionResults.flatMap((result) => result.stoppedInstances);
  const volumes = regionResults.flatMap((result) => result.volumes);
  const ecsServices = regionResults.flatMap((result) => result.ecsServices);
  const codeBuildProjects = regionResults.flatMap((result) => result.codeBuildProjects);
  const logGroups = regionResults.flatMap((result) => result.logGroups);
  const loadBalancers = regionResults.flatMap((result) => result.loadBalancers);
  const rdsInstances = regionResults.flatMap((result) => result.rdsInstances);
  const natGateways = regionResults.flatMap((result) => result.natGateways);
  const addresses = regionResults.flatMap((result) => result.addresses);
  const cpuAverages = new Map(regionResults.flatMap((result) => Array.from(result.cpuAverages.entries())));

  const findings = [
    ...instanceFindings(instances, cpuAverages),
    ...stoppedInstanceFindings(stoppedInstances),
    ...volumeFindings(volumes),
    ...ecsFindings(ecsServices),
    ...natGatewayFindings(natGateways),
    ...addressFindings(addresses),
  ].sort((a, b) => {
    const priorityOrder = { High: 0, Medium: 1, Low: 2 };
    return (priorityOrder[a.priority] ?? 9) - (priorityOrder[b.priority] ?? 9) || a.service.localeCompare(b.service);
  });
  const summaries = serviceSummaries({ instances, stoppedInstances, cpuAverages, volumes, ecsServices, codeBuildProjects, logGroups, loadBalancers, rdsInstances, natGateways, addresses });

  return {
    checkedAt: new Date().toISOString(),
    region: auditRegions.join(", "),
    regions: auditRegions,
    roleArn: roleArn || "",
    counts: {
      runningInstances: instances.length,
      stoppedInstances: stoppedInstances.length,
      unattachedVolumes: volumes.length,
      ecsServices: ecsServices.length,
      codeBuildProjects: codeBuildProjects.length,
      logGroups: logGroups.length,
      loadBalancers: loadBalancers.length,
      rdsInstances: rdsInstances.length,
      natGateways: natGateways.length,
      unassociatedElasticIps: addresses.length,
      findings: findings.length,
    },
    auditScope: ["EC2", "EBS", "ECS", "CodeBuild", "CloudWatch Logs", "Load Balancers", "RDS", "NAT Gateways", "Elastic IPs"],
    resources: {
      instances: instances.map((instance) => ({ ...instance, averageCpu14Days: cpuAverages.get(instance.id) ?? null })),
      stoppedInstances,
      unattachedVolumes: volumes,
      ecsServices,
      codeBuildProjects,
      logGroups: logGroups.map((group) => ({
        logGroupName: group.logGroupName,
        storedBytes: numberValue(group.storedBytes),
        retentionInDays: group.retentionInDays || null,
      })),
      loadBalancers,
      rdsInstances,
      natGateways,
      unassociatedElasticIps: addresses,
    },
    serviceSummaries: summaries,
    findings,
    errors,
  };
}

module.exports = {
  runAwsResourceAudit,
};
