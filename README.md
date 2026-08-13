# Client Billing Tracker

Website for manually maintaining monthly client billing, replacing the repeated spreadsheet workflow.

The repo keeps frontend and backend together:

```text
client-billing/
  frontend/        Browser UI
  api/             Vercel serverless API
  backend/         Local API server
  backend/data/    Local JSON database file
```

## Features

- Add multiple client accounts.
- Enter AWS service costs month by month.
- Add new services when a project has a service not already listed.
- Add new projects/accounts from the sidebar or top action button. New projects start empty so each one can have its own services.
- Compare two months and add reason/active notes.
- Review cost reduction recommendations from the Cost Agent, including spend spikes, top service drivers, missing budgets, and inactive-project checks.
- Set per-project daily and monthly AWS budgets and send budget alerts to Slack or email.
- Track third-party vendors such as SendGrid and Twilio with multiple account details, billed amount, paid status, and billed period.
- Check live third-party billing status for configured providers from the app, with clear provider limitations where an API does not expose invoice payment status.
- Saves automatically through the backend to `backend/data/billing-data.json`.
- Import AWS monthly service costs from AWS Cost Explorer so service rows do not need to be typed manually.
- Export CSV for sheet sharing and JSON for backup/import.

## Run Locally

Use Node.js 18 or newer.

```bash
npm start
```

Then open:

```text
http://localhost:3000
```

You can also open `frontend/index.html` directly in a browser, but then it uses browser localStorage instead of the backend JSON file.

## Deploy To Vercel

This repo can be deployed as a single Vercel project.

Vercel uses:

```text
frontend/        Static website
api/             Serverless API routes
vercel.json      Routing config
```

For permanent deployed data, use Postgres, Vercel KV, or Upstash Redis.

For Postgres, add this environment variable in Vercel:

```text
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@178.156.191.244:5432/client_billing?sslmode=require
```

These separate names also work if you prefer them:

```text
DB_HOST=178.156.191.244
DB_NAME=client_billing
DB_PASSWORD=YOUR_PASSWORD
DB_PORT=5432
DB_SSL=true
DB_USER=postgres
```

The API stores the full billing tracker state in this table:

```sql
CREATE TABLE IF NOT EXISTS app_state (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
```

If the app connects as a limited user instead of `postgres`, grant:

```sql
GRANT CONNECT ON DATABASE client_billing TO client_billing_app;
GRANT USAGE ON SCHEMA public TO client_billing_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE app_state TO client_billing_app;
```

For Vercel KV or Upstash Redis, set these environment variables in Vercel:

```text
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
```

These names also work:

```text
KV_REST_API_URL
KV_REST_API_TOKEN
```

Without Postgres, KV, or Upstash, the deployed API can run, but saved billing data is not guaranteed to persist because Vercel serverless functions do not keep local JSON files permanently.

To import AWS billing data on Vercel, use OIDC instead of long-lived AWS keys.

In Vercel:

1. Open the project settings.
2. Go to **Security**.
3. Enable **Secure backend access with OIDC Federation**.
4. Use the Team issuer mode unless you have a reason to use Global.

In AWS IAM:

1. Create an OIDC identity provider for Vercel.
2. Create an IAM role that trusts the Vercel OIDC provider.
3. Give that role permission to read Cost Explorer.

Add this environment variable in Vercel:

```text
AWS_ROLE_ARN=arn:aws:iam::123456789012:role/VercelClientBillingRole
AWS_REGION=us-east-1
```

Example trust policy for Vercel Team issuer mode:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::123456789012:oidc-provider/oidc.vercel.com/YOUR_TEAM_SLUG"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "oidc.vercel.com/YOUR_TEAM_SLUG:aud": "https://vercel.com/YOUR_TEAM_SLUG",
          "oidc.vercel.com/YOUR_TEAM_SLUG:sub": "owner:YOUR_TEAM_SLUG:project:YOUR_VERCEL_PROJECT_NAME:environment:production"
        }
      }
    }
  ]
}
```

The IAM role needs permission for:

```text
ce:GetCostAndUsage
```

Example role permission policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "ce:GetCostAndUsage",
      "Resource": "*"
    }
  ]
}
```

For separate client AWS accounts, prefer role-based access. Store only the client's role ARN in the project settings, for example:

```text
arn:aws:iam::123456789012:role/ClientBillingReadRole
```

The main role from `AWS_ROLE_ARN` needs this permission if it will assume separate client roles:

```text
sts:AssumeRole
```

Each client role needs `ce:GetCostAndUsage` and must trust the main AWS identity to assume it.

If you need local AWS import without Vercel OIDC, the code still supports standard AWS credentials:

```text
AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY
AWS_SESSION_TOKEN
```

If your clients are linked accounts inside one AWS Organization, use credentials from the management/payer account and enter each client's 12-digit linked account ID in the sidebar. If the field is empty, the import pulls costs available to the configured AWS identity without a linked-account filter.

## Cost Agent

The Cost Agent turns saved billing data into cost-reduction tasks. It does not reduce cloud cost automatically; it shows which project or service needs attention and what the team should do next.

It works like this:

1. Compare the selected month with the previous month.
2. Find the project and cloud service causing the cost.
3. Explain why that service can increase cost.
4. Show concrete reduction steps.
5. Show the likely owner, such as DevOps, developers, billing admin, or project manager.

The recommendations focus on:

- Projects with the largest month-over-month increases.
- Services that drive the highest spend or biggest increases.
- Practical actions such as stopping unused servers, reducing CI builds, lowering log retention, deleting old snapshots, setting lifecycle rules, and adding budgets.
- Projects with spend but no monthly alert budget.
- Projects that dropped to zero cost and may need cleanup of stale resources or subscriptions.

For AWS, import Cost Explorer data first so the agent can analyze real service-level costs. For GCP, Azure, and Hetzner, the agent uses the manually entered service costs.

The main Cost Agent screen shows the highest priority actions first. The full technical report is available under **View full technical report**.

The full report combines billing and live resource data. Billing-only rows are still actionable: the agent uses service cost, project share, provider share, and month-over-month movement to explain why a service may be high and how to reduce it.

```text
Project | Service | Cost | Live resources | Status | Evidence | Why high | How to reduce | Owner
```

Example:

```text
1st Org | EC2 | $120.00 | 3 running instances | 1 low CPU instance | i-abc average CPU below 5% | Running or oversized compute can increase cost | Stop, schedule, or downsize | DevOps
```

Current accuracy level:

- Accurate for billing evidence: project totals, service totals, month-over-month changes, missing budgets, and zero-cost projects.
- Rule-based for reduction steps: if the bill says EC2, ECS, CodeBuild, CloudWatch, storage, traffic, or database cost exists, the agent shows the matching cost-reduction checklist.
- Live AWS resource audit: use **Run live AWS audit** on the Cost Agent page to inspect EC2, EBS, ECS, CodeBuild, CloudWatch Logs, Load Balancers, RDS, and CloudWatch CPU data for AWS projects with a role ARN.

The live resource audit endpoint is:

```text
/api/aws-resource-audit
```

It uses the project's AWS role ARN and returns findings such as:

- Running EC2 instances with very low CPU.
- Running EC2 instances that need ownership review.
- Unattached EBS volumes.
- ECS services with desired/running/pending task counts.
- CodeBuild project counts.
- CloudWatch log groups without retention.
- Load balancer counts.
- Available RDS database counts.

Each project that needs live audit must have an AWS role ARN in the project settings. A linked account ID is enough for billing import, but live resource audit needs a role ARN so the app can call resource APIs inside that account.

To add evidence-based GPT or Claude recommendations, configure one server-side key:

```text
OPENAI_API_KEY=...
OPENAI_COST_AGENT_MODEL=gpt-4o-mini
```

or:

```text
ANTHROPIC_API_KEY=...
ANTHROPIC_COST_AGENT_MODEL=claude-sonnet-4-20250514
```

Do not put either key in `frontend/` or browser storage. **Run Cost Agent** first refreshes the selected month's billing, then collects live AWS resource evidence, and finally sends only that evidence to the configured model. OpenAI is used when both provider keys are configured.

The model is instructed not to invent resources or savings. Billing-only services are marked as unverified until the AWS role and audit APIs return matching evidence. The current live inventory covers the configured audit region and the services listed below; “all account resources” requires extending the audit across every enabled AWS region and any additional service APIs used by the account.

The client/project role needs read-only permissions like:

```text
ec2:DescribeInstances
ec2:DescribeVolumes
ecs:ListClusters
ecs:ListServices
ecs:DescribeServices
cloudwatch:GetMetricData
codebuild:ListProjects
logs:DescribeLogGroups
elasticloadbalancing:DescribeLoadBalancers
rds:DescribeDBInstances
```

The main role from `AWS_ROLE_ARN` also needs `sts:AssumeRole` for each client/project role.

## Budget Alerts

Each AWS project can have:

```text
Daily alert budget
Monthly alert budget
```

Set these from the project sidebar. A value of `0` or blank means that budget alert is off.

The scheduled alert endpoint is:

```text
/api/budget-alerts
```

The scheduled AWS month-to-date import endpoint is:

```text
/api/aws-sync
```

## Live Third-party Billing Status

The Third-party page has **Check Live Status** for provider-side billing checks.

Configure these environment variables for the providers you want to query:

```text
AZURE_TENANT_ID
AZURE_CLIENT_ID
AZURE_CLIENT_SECRET
AZURE_BILLING_ACCOUNT_ID

GCP_BILLING_ACCOUNT_ID
GCP_SERVICE_ACCOUNT_JSON
# or GCP_ACCESS_TOKEN

SENDGRID_API_KEY

TWILIO_ACCOUNT_SID
TWILIO_AUTH_TOKEN
```

Azure can return invoice data from Microsoft Billing. GCP currently confirms billing account state through Cloud Billing, but the Cloud Billing REST API does not expose a simple invoice paid/unpaid flag. SendGrid returns live credit balance when the account plan allows the credits endpoint; otherwise the app can only confirm the API key/account is reachable. Twilio returns live balance and usage data. SendGrid and Twilio do not expose a simple invoice paid/unpaid flag through the endpoints used here.

It runs daily from `vercel.json`:

```text
0 3 * * *  budget alerts
15 3 * * * AWS cost sync
```

That checks:

- Daily budget: yesterday's AWS Cost Explorer total.
- Monthly budget: current month-to-date AWS Cost Explorer total.
- AWS cost sync: current month service totals through today, then saves them back into the billing table for each AWS project with a linked account ID or role ARN.

To send Slack alerts, add this Vercel environment variable:

```text
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
```

To send email alerts through Resend, add:

```text
RESEND_API_KEY=re_...
ALERT_EMAIL_FROM=Billing Alerts <alerts@your-domain.com>
ALERT_EMAIL_TO=devops@example.com,finance@example.com
```

To protect manual calls to the endpoint, add either:

```text
BUDGET_ALERT_SECRET=YOUR_SECRET
```

or:

```text
CRON_SECRET=YOUR_SECRET
```

Then call manually with:

```bash
curl -H "Authorization: Bearer YOUR_SECRET" https://YOUR_DOMAIN/api/budget-alerts
```

Use this only for testing if you need to resend an alert for a period that was already sent:

```bash
curl -H "Authorization: Bearer YOUR_SECRET" https://YOUR_DOMAIN/api/budget-alerts?force=true
```

Deploy steps:

1. Push this repo to Bitbucket.
2. In Vercel, choose **Add New Project**.
3. Import the Bitbucket repo.
4. Keep framework as **Other**.
5. Root directory: project root.
6. Build command: leave empty or use `npm run vercel-build`.
7. Output directory: leave empty.
8. Add `DATABASE_URL`, or the KV/Upstash environment variables.
9. Add `AWS_ROLE_ARN` and `AWS_REGION` if you need AWS import or budget alerts.
10. Add `SLACK_WEBHOOK_URL` or the Resend email variables if you need notifications.
11. Deploy.

## Bitbucket

VS Code shows **Publish to GitHub** because this local repository has no remote configured and GitHub is VS Code's default publish provider. You can still use Bitbucket.

After creating the Bitbucket repository, run:

```bash
git branch -M main
git remote add origin https://bitbucket.org/<workspace>/<repo>.git
git add .
git commit -m "Create client billing tracker"
git push -u origin main
```
