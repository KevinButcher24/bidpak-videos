<!-- Source: Kevin, Word document "BidPak Release Notes: Scheduling, Work Orders, Time Sheets, Roles & Unlimited Use", shared Dec 9, 2026. -->

# BidPak Release Notes: Scheduling, Work Orders, Time Sheets, Roles & Unlimited Users

Dec 8, 2026 · @BidPak AI Estimator

## Release overview

BidPak now runs your jobs after the proposal is signed, not just before.
This release adds a company Schedule, Work Orders for every person on
every stage, a Field Dashboard with a time clock, Timesheets for
payroll, and role-based logins for your whole team, with no limit on
users.

One set of records drives everything. When a customer approves a
proposal, the job becomes a stage schedule. Each crew member gets a work
order, clocks in and snaps receipts there, and those hours and costs
roll up automatically: person → work order → stage → project. The hours
you pay are the same hours that show as labor cost on the job.

This release is available to all BidPak customers at no extra cost.

## What's new

| Feature                        | What it does                                                                                                                                                                                                                               | Who uses it                                |
|--------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------|
| Schedule                       | Company calendar in Month, Week, Day and Gantt views, colored by project type (Service red, Residential blue, Commercial yellow). Approved jobs become stages with labor budgets, dependencies and tentative holds until you confirm them. | Admin, Project Manager, Service Tech, CSR  |
| Work Orders                    | One work order per person per stage, created from the schedule. Holds job details, instructions, office messages, stage progress (25 / 50 / 75 / 100%), photos, Snap Receipt, Log Material, Clock In and Job Done.                         | Everyone in the field; office can view all |
| Field Dashboard and time clock | Each tech's day in one screen: today's jobs, On My Way, Directions, Message, start and end shift. Shift time, job time and optional stage time are tracked separately.                                                                     | Field roles                                |
| Timesheets                     | Reads shift and job punches automatically. Shows Paid, On jobs and Non-job hours per person, flags days for review, locks approved periods and exports a payroll CSV.                                                                      | Admin, Project Manager                     |
| Budget vs Actual               | Real-time job costing: actual hours from the time clock and material from POs and receipts, compared to the bid per stage and per project.                                                                                                 | Admin, Project Manager, Estimator          |
| Roles and permissions          | BidPak Users and Team Members are now one list. Every person has their own login and one of nine roles that controls what they can see and do.                                                                                             | Admin                                      |
| Unlimited users                | The 5-user cap is gone. Add every office person, estimator and crew member at no added cost.                                                                                                                                               | Admin                                      |

Only approved projects get work orders and purchase orders, so nothing
reaches the field until the customer has signed.

## How to add users and assign roles

Start here. Every crew member needs a login before they can receive work
orders or clock in.

1.  Go to **Settings → Users & Roles** (Admin only).

2.  Click **Add User** at the top right.

3.  Enter the person's name and email address. Every person needs an
    > email, and a personal address is fine.

4.  Pick a role from the table below, then click **Send Invite**.

5.  The person opens the invite email, creates a password or signs in
    > with Google, and lands on the screen that fits their role.

6.  To change a role later, open the person's row, pick the new role and
    > save. The change takes effect the next time they load a page.

| Role            | What they can do                                                                                                                                                                                   |
|-----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Admin           | Everything, including Company Settings and Users & Roles                                                                                                                                           |
| Project Manager | Everything Admin can, except Company Settings and Users & Roles                                                                                                                                    |
| CSR             | Customers, leads, scheduling and office communication                                                                                                                                              |
| Estimator       | Design, take-offs and proposals                                                                                                                                                                    |
| Service Tech    | Service calls on any project: build and send proposals and invoices, schedule appointments, create Service projects, work their own work orders. No costs, labor rates, margins or purchase orders |
| Lead Journeyman | Their own work orders and time, plus view-only access to their crew's time                                                                                                                         |
| Journeyman      | Their own work orders, time clock, receipts and material                                                                                                                                           |
| Apprentice      | Their own work orders, time clock, receipts and material                                                                                                                                           |
| Helper          | Their own work orders, time clock and Log Material                                                                                                                                                 |

Anyone, including Helpers, can log material on their work order.

## Permission matrix

Each role sees only what its job needs. Admins control everything,
office roles run sales and scheduling, and field roles work their own
assigned jobs.

<img src="media/image1.png"
style="width:6in;height:7.92857in"
alt="Permission matrix · 9 roles × 21 areas" />

Permission matrix · 9 roles × 21 areas

- **Project Manager** matches Admin everywhere except Company Settings
  > (billing, subscription, Distributor Pricing Sync) and Users & Roles.

- **Service Tech** runs service calls on any project: proposals,
  > invoices, scheduling and new Service projects. Proposals use your
  > preset pricing, so Service Techs never see costs, labor rates or
  > margins. They can't create Residential or Commercial projects or
  > purchase orders.

- **Crew** means everyone assigned to the same work order or stage. A
  > Lead Journeyman can view crew time but can't edit or approve it.

- **Log Material** is open to every role on any project they're assigned
  > to.

- Field roles see the customer's name, address and phone on assigned
  > jobs, for On My Way, Directions and Call Customer.

## How to schedule jobs and crews

Approving a proposal sends the job to the Schedule. You turn it into
stages, assign people and confirm the dates.

1.  **Approve the proposal.** The project appears on the Schedule ready
    > to plan. Only accepted optional add-ons create stages.

2.  **Open Schedule** from the left navigation and pick a view: Month,
    > Week, Day or Gantt. Gantt is best for multi-stage projects.

3.  **Add stages** to the project, such as Rough-In, Trim and Final.
    > Give each stage a labor budget in hours, or as a percent of the
    > take-off's budgeted labor.

4.  **Set dependencies.** A stage can start at the same time as another,
    > or a set number of days after another finishes. If an earlier
    > stage slips, every stage after it moves automatically.

5.  **Assign crew** to each stage. BidPak creates one work order per
    > person per stage.

6.  **Confirm the dates.** Stages show as tentative holds until you
    > confirm them. Confirm when the customer agrees to the date.

7.  **Reschedule or reassign** by dragging a stage to a new date or
    > changing who is assigned. Their work orders update to match.

Tip: change orders add or change stages on an existing project, so the
schedule, budget and work orders stay in step with the approved scope.

## How to work a job from the work order

The Field Dashboard shows each tech's day. Everything that gets recorded
happens inside the work order.

**For the office**

1.  Assign a person to a stage on the Schedule. Their work order is
    > created and appears on their Field Dashboard.

2.  Add job instructions and any message for the crew in the work
    > order's message thread.

3.  Use an **Urgent Message** when something must be handled before the
    > job can be marked done.

**For the crew**

1.  Open **Field Dashboard**. Today's jobs are listed as cards.

2.  Tap **On My Way** to let the office know, and **Directions** for
    > navigation.

3.  Tap **Open Work Order**, then **Clock In**. If no shift is running,
    > clocking in starts one automatically and the job shows In Progress
    > on the Schedule.

4.  Optional: **Clock In to Stage** to put time against one stage.

5.  Tap the stage progress buttons (25 / 50 / 75 / 100%) as work moves
    > along, and add photos.

6.  Tap **Snap Receipt** to photograph a supply-house receipt. The total
    > is read from the photo and added to the project's costs.

7.  Tap **Log Material** to record material used from the truck or job
    > stock.

8.  Tap **Job Done** when finished. It clocks out everyone still on that
    > work order.

9.  Tap **End Shift** on the Field Dashboard at the end of the day. A
    > short summary shows before the shift closes.

## How to review and approve time sheets

Nobody types hours in. Timesheets read the shift and job punches from
the time clock.

**Set up once**

1.  Go to **Settings → Time Tracking**.

2.  Choose the mode: full time card (shifts and jobs) or job time only.

3.  Set your time zone and pay period.

4.  Set how much non-job time flags a day for review. Non-job time is
    > shift time not spent on a job, such as travel, the supply house or
    > the shop.

**Every pay period**

1.  Open **Timesheets** from the left navigation (Admin and Project
    > Manager).

2.  Use the arrows to pick the pay period. The top shows crew totals for
    > Paid, On jobs and Non-job hours.

3.  Review each person's row: paid hours per day, plus Paid, Job,
    > Non-job and Job % for the period. Flagged days need a look before
    > approval.

4.  Click **Approve** on each row. If the person still has an open
    > shift, it must be ended first.

5.  Approval locks that period. Entries can't be added, edited or
    > deleted until an Admin clicks **Reopen**.

6.  Click **Export Payroll CSV** to download one row per person per day
    > with shift in and out, lunch, paid, job and non-job hours, and
    > projects. Send it to your payroll provider, which applies pay
    > rates and overtime.

Crew members can check their own week anytime from **View My Time Log**
on the Field Dashboard. Lead Journeymen can view their crew's time but
can't approve it.

## How to track budget vs actual job costs

BidPak shows what each job is really costing while the work is
happening, not after the final invoice. Every clock punch and every
receipt lands on a work order, so actual hours and material costs build
up in real time against what you bid.

| Cost        | Budget comes from                                                                 | Actual comes from                                                | Where you see it                                                                                            |
|-------------|-----------------------------------------------------------------------------------|------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|
| Labor hours | Each stage's labor budget, in hours or a percent of the take-off's budgeted labor | Crew clock-ins on their work orders, including Clock In to Stage | Project › Schedule tab: budgeted, actual and remaining hours per stage, plus project labor health           |
| Material    | The project's purchase order budget                                               | Purchase orders, Snap Receipt totals and Log Material entries    | Purchase Orders page: Total Budget, Total Ordered and Budget Variance; receipts and material on the project |

**Check a job's labor**

1.  Open the project and go to the **Schedule** tab.

2.  Read each stage's budgeted, actual and remaining hours. A stage with
    > little time left and work still open is about to run over.

3.  Check **labor health** for the project as a whole.

4.  On the Schedule, each job's calendar bar shows a progress strip, so
    > you can spot trouble without opening the project.

**Check a job's material**

1.  Open **Purchase Orders** and filter to the project.

2.  Compare **Total Budget** to **Total Ordered**. **Budget Variance**
    > shows how far over or under you are.

3.  Open the project to see supply-house receipts from Snap Receipt and
    > material logged from the truck, alongside the POs.

**When the estimate changes**

If you change the take-off after the job is scheduled, stages budgeted
as a percent recalculate automatically. Stages budgeted in hours keep
their hours and show a drift flag, so you decide whether to change them.
Approved change orders add or change stages, so the budget always
matches the approved scope.

Labor actuals are tracked in hours. Your payroll provider applies pay
rates and overtime from the payroll CSV.

Tip: compare budget vs actual on every finished job. It is the fastest
way to learn which assemblies and labor units in your bids need
adjusting.

## Plan and support

Everything in this release is included in your BidPak subscription at
\$179 per month, with unlimited users. There is nothing to turn on; the
new pages are live for every account.

Before you go:

- Shift time for hourly office staff (CSRs, estimators, project
  > managers) is not tracked yet. Time tracking covers field roles in
  > this release.

- Short how-to videos for each section are coming to the in-app help
  > center.

Questions or something not working as described? Use the **Hey BidPak**
chat in the app or email support, and we'll help you get set up.
