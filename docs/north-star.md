# Hexapod.info north star

Draft for JC, 2026-12-18. Nothing here is decided until JC and Taedyn agree to it.

## The honest read

Right now the site is impressive and Taedyn has nothing left to do on it. Agents wrote the CAD, firmware, cost sheets, simulators and vision code in two days. None of it has touched a bench: 0 parts ordered, 0 STLs printed, 0 measurements, every price marked `(?)`.

That is the main risk to all three goals:

- **Bonding** comes from doing something together, and a finished dashboard is something to look at, not do.
- **Learning** comes from being stuck and getting unstuck. Pre-solved problems skip that.
- **Career** value comes from work Taedyn can defend line by line in an interview. He cannot defend what an agent wrote for his dad.

So the product is not the website or even the robot. **The product is Taedyn, with evidence.** The robot is the excuse, the site is the record.

## What we are actually building

A public engineering notebook, owned by Taedyn, that shows a recruiter in two minutes that he can design, build, measure and explain real electrical hardware. And a standing reason for the two of you to talk every week about something you both care about.

## Roles

| Who | Role | Not their role |
|---|---|---|
| Taedyn | Lead engineer. Picks the build, makes the calls, writes the reports, owns the repo. | Executing dad's plan. |
| JC | Sponsor and client. Funds parts, sets a real deadline, asks "show me it works", brings the real-world problems. | Doing the engineering, or having agents do it. |
| Kasper | Test operator. Runs the demo, breaks it, logs what failed. | |
| AI agents | Taedyn's tutor and junior staff, directed by him. | Author of his core EE work. |

One rule for AI use: **if he can't explain it at a whiteboard, it doesn't go on the site under his name.** Learning to direct agents well is itself a career skill, so the goal is not zero AI. It is that he stays the engineer of record.

## Make it an EE project, not a servo kit

Hobby servos on a PCA9685 breakout is mostly mechanical assembly and Arduino code. An EE hiring manager wants to see power, measurement, PCB design and control. The same robot can carry all four:

1. **Measure before trusting.** Scope the 5 V rail during a shoulder stall. Log real servo current against the datasheet. The 2.41x shoulder margin on the site is a calculation; the first lab report is whether it's true.
2. **Design a board.** Replace the breakout and loose wiring with his own KiCad PCB: servo power distribution, per-channel current sensing, fusing, reverse-polarity protection. Order it, bring it up, document the bugs. A fabricated board with a bring-up log is the single strongest portfolio item available here.
3. **Close a loop.** HEX-6P ball balancing with the IMU: step response, tuning, plots. This is the controls coursework made visible.
4. **Write it like an engineer.** One page per lab: problem, schematic, method, measured result, what he would change.

## The rhythm (this is the bonding part)

- **Now:** winter break `(?)` is the best window of the year. Order AR-6S parts and get to first motion at the same bench, in person.
- **Weekly during term:** 30 minutes, same day each week. He demos, JC asks client questions. One log entry posted after.
- **Each term:** one lab report shipped, one short demo video.
- **Each break:** one build weekend together on the next hard thing.

Keep it small enough that it survives midterms. A project that dies in week 5 teaches the wrong lesson.

## What changes on the site

- **Flip ownership.** The live repo stays `LegionsEnd/hexapod-info`. JC contributes by pull request into his repo, not the other way round. His GitHub history is part of his resume.
- **Lead with his log**, not the cost explorer. Newest bench entry on top.
- **Label everything** `simulated` or `measured`. Today the whole site is `simulated`. Watching those flip is the progress bar, and the honesty is what makes it credible.
- **Add a Lab Reports section** with a fixed template, and a **Decisions** log in his words (why this servo, why this board).
- **Add an About page**: who he is, resume, what he's looking for, demo video.
- **Freeze features.** No new site work from agents until first motion is logged. The site should trail the bench, never lead it.

## A year of this, roughly

| When | Milestone | Portfolio evidence |
|---|---|---|
| Winter break | AR-6S built, first motion | Build photos, first log, first measured number |
| Winter term | Power and current lab; PCB v1 designed | Scope captures, schematic, layout |
| Spring term | PCB brought up; pick-and-place demo | Bring-up log, demo video |
| Summer | HEX-6P closed-loop balance | Step plots, tuning write-up |
| Fall | Internship applications | Site + resume + pinned repo + 2 minute video |

Worth him checking at OSU `(?)`: robotics club, TekBots, and whether any of this can count toward a course project or undergrad research.

## Before anything else: ask him

The plan only works if it's his. Three questions for Taedyn, in person, not through the site:

1. Which part of this do you actually want to do: boards, code, mechanisms, controls?
2. What do you want to be able to say you built by next fall?
3. How much do you want me and the agents involved, and where should we stay out?

His answers override everything above.
