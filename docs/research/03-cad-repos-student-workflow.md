# CAD repos, OSU build resources, and the GitHub handoff

Checked 2026-12-16 against live GitHub, Printables, Thingiverse, Instructables, OSU, GitHub Education, Onshape, Autodesk, and SOLIDWORKS pages. Dollar figures below are the ones printed on those pages that day. Prices move. Re-open the BOM before buying.

No public repo named `JCisIT/taedyn-robotics` showed up in search on this date. Treat that name as the intended repo, not a live URL.

## 1. Arm CAD + code

Budget target is about $100–$180 in hobby-servo parts (SG90 / MG90S / MG996R or similar PWM servos, an Arduino or ESP board, a separate 5 V servo supply, and printed plastic). Stepper arms are listed so they are easy to set aside.

### Fits the hobby-servo budget

**EEZYbotARM MK1 and MK2 (daGHIZmo / EEZYrobots).** The cheap classic. MK1 is a small printed arm that keeps the MeArm linkage idea and redesigns the parts, including the gripper. Hardware called out on the Thing page is M4 screws and, for the vertical arm, brass tube. MK2 is the larger follow-on. MK3 replaces the servos with small steppers, so leave MK3 for later.

- MK1: https://www.thingiverse.com/thing:1015238
- MK2: https://www.thingiverse.com/thing:1454048
- MK3 (steppers, skip for this budget): https://www.thingiverse.com/thing:2838859
- ROS models of MK1/MK2, pointing at the same Things: https://github.com/inaciose/eezybotarm

**How To Mechatronics, smartphone-controlled printed arm.** Dejan’s tutorial: waist, shoulder, and elbow on MG996R; wrist roll, wrist pitch, and gripper on SG90; Arduino plus an HC-05. The author describes it as 5 degrees of freedom with a gripper (six servos). STL, circuit, and Arduino sketch are on the tutorial. This is a tutorial site, not a GitHub repo.

- https://howtomechatronics.com/tutorials/arduino/diy-arduino-robot-arm-with-smartphone-control/

**Modular 6DoF arm (sydaio, Printables).** Printed modules driven directly by MG996R (~€8 on the author’s note) and MG90S (~€3). The author states the pictured 6DoF arm is about €50 in bought plus printed material, on an ESP8266, and that it is a learning arm rather than a lifter. Direct fetch of Printables hit a bot wall on 2026-12-16; the live search snapshot of this URL included that description. Re-open the model page before slicing.

- https://www.printables.com/model/971320-6dof-robot-arm-modular-cheap-educational

**6 DOF arm, MG996R / MG90S (vishnusivampeta, Thingiverse).** Six-DOF printed arm. The Thing lists 5× MG996R, 4× MG90S, carbon-fiber rod, a PCA9685, and an Arduino or Raspberry Pi. CAD is public Onshape (links are on the Thing). The author marked instructions as still in progress.

- https://www.thingiverse.com/thing:6152986

**Educational 6DOF SG90 arm (tallerinventores).** Six TowerPro SG90s, Arduino Uno, about 7.5 W at 5 V, STLs in the repo, Firmata plus a Scratch project. The README is honest about limits: the gripper jaws have slop, and a fully extended horizontal pose overloads the base servos. Same design on Thingiverse.

- https://github.com/tallerinventores/educational-robot-arm-with-6DOF
- https://www.thingiverse.com/thing:436096

**SO-101 follower (TheRobotStudio / Hugging Face LeRobot).** Best modern printable arm whose official US parts table lands inside $180 for one arm, and it is the wrong servo family for a plain Arduino `Servo.h` sketch. One follower is listed at **$121.94** US (6× Feetech STS3215 bus servos at $13.89, control board, supply, clamp, cables). Two arms (leader + follower) are **$229.88**. The README says prices vary by country. STLs and STEP are in the repo. Control is serial-bus servos plus the LeRobot stack, not six PWM hobby servos on an Uno. Strong portfolio piece if the budget can buy bus servos. OSU’s own robotics-club coverage has students using an SO-101 (see section 3).

- https://github.com/TheRobotStudio/SO-ARM100
- Assembly: https://huggingface.co/docs/lerobot/so101

**MeArm, if a first weekend should be smaller than 6-DOF.** Four mini servos, inverse-kinematics library for Arduino, original files are laser-cut DXF. V0.4 is the widely remixed pocket arm. A printable V3 remix exists on Printables (search snapshot; confirm the model page). This is 4-DOF, not a Stewart-style or 6-axis industrial layout.

- https://github.com/MeArm/MeArm
- https://github.com/yorkhackspace/meArm
- https://www.thingiverse.com/thing:360108

**TinkerKit Braccio, official and outside this budget.** Arduino’s Braccio library is free. The arm itself is a purchased kit. The official store listed it at **€232.80** (struck-through €291) on 2026-12-16. That is a molded kit, not a free STL project.

- Library: https://github.com/arduino-libraries/Braccio
- Guide: https://www.arduino.cc/en/Guide/Braccio
- Store: https://store.arduino.cc/products/tinkerkit-braccio-robot

### Stepper arms (above the hobby-servo budget)

**BCN3D Moveo.** Educational open arm: CAD, STLs, BOM, user manual, and Marlin firmware in one repo. Arduino-controlled. Structure is fully printed. The README credits Andreas Hölldorfer’s BetaBots arm. Community write-ups describe NEMA 17 steppers; confirm the in-repo BOM before buying. This is a stepper arm, not an SG90 build.

- https://github.com/BCN3D/BCN3D-Moveo

**Annin AR2 (Chris Annin).** 6-axis desktop arm, 3D-printed or machined, geared steppers, Arduino sketch, PC control software, kinematics workbook, assembly manuals. Motors and drivers are called out from Stepperonline. A real industrial-style student project, and a stepper bill, not a $100 servo bill.

- https://github.com/chris-annin/ar2
- https://www.anninrobotics.com/

**Annin AR4.** Current generation. Official HMI repo (Python, Teensy 4.1 firmware under `sketches/`). ROS 2 stacks exist separately. Downloads page hosts STLs, manuals, and firmware. Closed-loop stepper gearmotors, not hobby servos. Read the license file in the repo before any use beyond a personal or classroom build.

- https://github.com/Annin-Robotics/ar4-hmi
- https://github.com/Annin-Robotics
- https://anninrobotics.com/downloads/
- ROS 2 (Ekumen): https://github.com/Ekumen-OS/ar4

### Practical pick for this team

Start with EEZYbotARM MK2 or the How To Mechatronics six-servo arm so the first motion is PWM servos on an Arduino. Use the sydaio or vishnusivampeta 6DoF Things when the goal is six revolute joints on MG996R/MG90S. Keep SO-101 as the “stretch that still has a published US total under $180 for one arm” if Taedyn wants LeRobot on the portfolio. Park Moveo, AR2, and AR4 until a stepper budget exists.

## 2. Rotary-servo Stewart platforms

These are parallel 6-DOF platforms (surge, sway, heave, roll, pitch, yaw) driven by hobby RC servos. Full-size motion sims that use 750 W AC servos are a different machine and are left out.

**ESP32 Stewart platform (NicHub).** The most complete hobby rotary-servo package found: Arduino-C kinematics (`Hexapod_Kinematics.cpp`), PlatformIO firmware, Nunchuck and G-code control, geometry notes, a DXF for the two base plates, and a zipped STL for the top plate. BOM is 6× MG996R-class servos, a PCA9685 (move it to I²C `0x41`), an ESP32, and a 5 V / 10 A supply. The author says the MG996R clones he used were poor. Kinematics credit goes to `xoxota99/stewy`.

- https://github.com/NicHub/stewart-platform-esp32

**Stewduino, ball-balancing Stewart (xoxota99).** Six servos, inverse kinematics, PID, resistive touchscreen, and a Wii Nunchuck, aimed at keeping a ball on the plate. Firmware targets Teensy 3.x via PlatformIO. CAD is under `doc/CAD files/`. This is the ball-balancing reference. It is GPL-3.0.

- https://github.com/xoxota99/stewy

**Rotary Stewart Platform (ThomasKNR) + Instructables.** Small RC-servo Stewart on Arduino, with LCD and infrared remote. Repo holds the Arduino sketch, a C++ serial control library, and DXF laser-cut templates (QCAD), not FDM STLs. Build write-up is the Instructable.

- https://github.com/ThomasKNR/RotaryStewartPlatform
- https://www.instructables.com/Arduino-controlled-Rotary-Stewart-Platform/

**9g OpenSCAD Stewart (Cheekio).** Printed base, top, arms, and servo holders as OpenSCAD plus STL, for 9g servos and an Arduino. The repo has the models and a one-paragraph README. No kinematics sketch is in the file list. Use it for the plastic, and take the math from NicHub or stewduino.

- https://github.com/Cheekio/stewart_platform

**3-DOF SG90 platform, one-evening cousin (Valentin Bhend, Printables).** Three SG90s, two plates, ball or maze top. The author points at a reinforcement-learning repo. This is tilt plus heave, not 6-DOF. Useful only as a first servo-platform evening.

- https://www.printables.com/model/1532338-simple-3dof-stewart-platform
- Code the author links: https://github.com/ValentinBhend/RealGym

### Practical pick for this team

Print Cheekio or NicHub’s plates, drive six servos from an Arduino or ESP32, and start from NicHub’s `Hexapod_Kinematics.cpp` or stewduino if the demo is a ball on a plate. ThomasKNR is the right read when the table will be laser-cut acrylic instead of printed.

## 3. OSU student perks and places to print

Taedyn is the student. These accounts should be his, with `@oregonstate.edu` on the application. JC does not need to be on any of them.

### GitHub Student Developer Pack

Apply at https://github.com/settings/education/benefits (pack home: https://education.github.com/pack). Rules, from GitHub’s student application doc: enrolled in a degree or diploma program, a personal GitHub account, age 13+, and proof of enrollment. If the form asks for a school email, add and verify `@oregonstate.edu` on the GitHub account first. If that domain is not recognized, GitHub Education support asks for the school name, website, and domain.

- https://docs.github.com/en/education/explore-the-benefits-of-teaching-and-learning-with-github-education/github-education-for-students/apply-to-github-education-as-a-student

Offers read off the live pack page on 2026-12-16 (wording is GitHub’s, not a blog’s):

- **GitHub Pro** while a student.
- **GitHub Copilot Student**: unlimited code completions, an allowance of GitHub AI Credits, limited chat and agent use, auto model selection only. The live offer is Copilot Student. It does not say Copilot Pro.
- **GitHub Codespaces**: free Pro-level access on the student account.
- **JetBrains**: free student subscription, renewed annually (IntelliJ IDEA, PyCharm, and the other desktop IDEs).
- **Microsoft Azure**: 25+ services plus **$100** Azure credit, for students **18+**. Taedyn is 19, so the age gate is met. No credit card, per the pack blurb.
- **Namecheap**: 1 year on a `.me` domain.
- **Name.com**: one free domain on a selected extension (the page lists examples such as `.live`, `.studio`, `.software`, `.app`, `.dev`).
- **.TECH**: one standard `.tech` domain free for 1 year.
- **Heroku**: **$13** USD per month for 24 months.
- **MongoDB Atlas**: **$50** in credits, plus Compass and MongoDB University.

DigitalOcean credit was not on that pack page. Do not plan on it.

GitHub’s own Pages offering is free for a public repo on GitHub Free. The student pack’s domain offers are how a custom hostname gets attached later. Pages setup is in section 4.

### CAD licenses

**Onshape Education, Student plan.** Free. Parts, assemblies, drawings, basic data management, unlimited private documents. Onshape compares it to the Standard plan at $1,500/year. For degree- or certificate-seeking students at accredited schools, classroom work, clubs, and academic research. Renew while still eligible. Not for commercial work.

- https://www.onshape.com/en/education/plans
- https://www.onshape.com/en/education/sign-up
- https://cad.onshape.com/help/Content/manage_student_account.htm

**Autodesk Fusion.** Two different free tiers. The **Education plan** is a one-year, renewable, full-feature seat for a qualifying student (SheerID checks enrollment; school email is the usual path). The **personal-use** license is a limited hobby seat (Autodesk’s help text: 3 years, non-commercial, under $1,000/year revenue, limited CAM and electronics). For a university design course, the Education plan is the one to request. DAMLab computers on campus already have Fusion 360 installed (below).

- https://www.autodesk.com/campaigns/education/student-design
- https://www.autodesk.com/support/account/education/students-educators/overview
- https://help.autodesk.com/view/fusion360/ENU/?caas=caas/sfdcarticles/sfdcarticles/How-to-activate-start-up-or-educational-licensing-for-Fusion-360.html

**SOLIDWORKS.** Design Standard for students is offered free via a form (qualified student, or a qualified instructor). The license is education use, not commercial. Premium for students was listed at **$60 USD/year** on the students page (simulation, rendering, CAM). Student teams can apply for a free sponsorship (desktop, cloud, or both).

- Free Design Standard form: https://www.solidworks.com/product/students/design-standard-form
- Students overview (Premium price): https://www.solidworks.com/product/students
- Team sponsorship: https://www.solidworks.com/product/students/solidworks-sponsorship-student-teams
- Free student license terms: https://www.solidworks.com/support/free-student-license-agreement

### Campus shops (Corvallis)

Hours and door rules below are what the pages said on 2026-12-16. Club meeting times and Merryfield door hours were not on those pages.

**DAMLab, Buxton Hall.** College of Business and College of Engineering. 3D printers, laser cutters, CNC mills. Lab computers include Autodesk (AutoCAD and Fusion 360), Cura, and PrusaSlicer. Staffed by student employees **5 to 9 p.m., seven days a week**, plus appointments. A Canvas safety quiz is mandatory. Key-card access is for first-year Business and Engineering students living in Buxton, Hawley, Cauthorn, Poling, and Weatherford. Other residence-hall Business and Engineering students can request staffed-hours access. The page says non-residence-hall students do not get DAMLab access except for LLC coursework or a scheduled College of Business / College of Engineering club event, and it points non-residence-hall engineering students at the Engineering Makerspace in **Merryfield Hall**. Design students are pointed at the Design & Create Lab in Milam.

- https://business.oregonstate.edu/student-life/resources/damlab

**Engineering Makerspace, Merryfield Hall.** Named by DAMLab as the shop for engineering students who do not live in the residence halls. Room number, tool list, and hours were not on the DAMLab page. Confirm at the MIME front desk or the shop door. (?)

**3D Printing Club.** College of Engineering student club. The club homepage (search snapshot of the live page, 2026-12-16) describes training, 15+ printers, and free filament and print time. Meeting place and weekly hours were not in that snapshot. (?)

- https://groups.engr.oregonstate.edu/3dpc/home

**TekBots (EECS).** Student staff in **KEC 1110**. The FAQ points at a 3D-printing page and a laser-cutting page (stencil, 3 mm or 5 mm acrylic or plywood, max cut about 290 mm × 220 mm). The makerspace store lists 3D printing at **$0.20 per gram**, plywood and acrylic laser cuts at a few dollars a sheet. Store hours were not in the FAQ text. (?)

- FAQ: https://eecs.engineering.oregonstate.edu/education/tekbotSuite/tekbot/pages/info.php
- Store category: https://secure.touchnet.net/C20159_ustores/web/store_cat.jsp?CATID=192&STOREID=8

**MIME instructional labs.** The lab-access table includes a Robotics Education Lab on the Graf Hall 2nd-floor high bay. That table is course-lab access (training, PPE, hours that depend on the term), not a public walk-in. Read the current row before assuming after-hours use. (?)

- https://engineering.oregonstate.edu/MIME/mymime/lab-access-overview-instructional-labs

A June 2026 College of Engineering story describes students in the college Innovation Labs in Merryfield Hall printing parts and running an SO-101 with NVIDIA Isaac GR00T, with the Dynamic Robotics and Artificial Intelligence Lab offering a Unitree Go2. That is a club/lab scene, not a published shop schedule.

- https://engineering.oregonstate.edu/all-stories/building-robots-matter

## 4. What JC needs from Taedyn, and the workflow

### The only ask

**Taedyn’s GitHub username.** That is the whole handoff. With it, JC can invite him, and the family site can show his commits.

Second, Taedyn turns on the Student Developer Pack himself (section 3) with `@oregonstate.edu`. JC cannot apply as him. Copilot, JetBrains, Azure, and the free domain are his student benefits.

No daily standup. No commit quota. The visible check-in is a milestone: the arm does a new thing, the site says so.

### Who owns the repo

Two setups both work. Prefer the first so the portfolio stays under Taedyn’s name and the family still has a copy.

1. **Taedyn creates the repo** (or accepts ownership of `taedyn-robotics`) and invites JC as a collaborator with the Write role, not Admin. Taedyn merges his own work. JC clones, reads, and pushes only when Taedyn asks (a photo, a parts note, a Pages fix).
2. **The repo lives at `JCisIT/taedyn-robotics`.** JC (org owner) opens the repo → **Settings → Collaborators and teams** (GitHub’s label is “Manage access”) → **Add people** → Taedyn’s username → role **Write**. Taedyn pushes branches and opens pull requests. He merges them himself when the milestone is real. JC does not review every push.

Org access docs: https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/managing-an-individuals-access-to-an-organization-repository

Protect `main` only enough that the live site cannot be wiped by a bad push: require a pull request to merge, allow Taedyn to merge without a second approval. That is a seatbelt, not a review board.

### GitHub Pages

On a public repo, Pages is free (GitHub Free organizations must keep the repo public for Pages).

1. Repo → **Settings → Pages**.
2. Build from `main` and the `/docs` folder, or from a GitHub Actions static-site workflow.
3. The project URL is `https://<owner>.github.io/taedyn-robotics/` (owner is `jcisit` or Taedyn’s username, lowercased).
4. Optional later: point a Namecheap `.me` or Name.com domain from the student pack at that site.

Docs: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site

The site reads one file, `progress.json`, and renders it. Dad and Kasper open the site. They do not need repo access to see progress.

### Milestones and issues

Use GitHub Issues for build steps Taedyn actually cares about (base printed, shoulder moves, IK holds a pose, hexapod balances a ball, portfolio page has photos). Group them into a few Milestones (Arm v0, Arm v1, Hexapod v0, Site). Create them from the Issues tab → Milestones.

- https://docs.github.com/en/issues/using-labels-and-milestones-to-track-work/about-milestones

Closing the milestone is the moment `progress.json` changes. Mid-week commits can pile up on a branch with no audience.

### `progress.json`

Keep it at `docs/progress.json` (or the site root if Pages publishes `/docs`). The page fetches this file and draws the bars. Shape:

```json
{
  "updated": "2026-12-16",
  "project": "Taedyn robotics",
  "milestones": [
    {
      "id": "arm-v0",
      "title": "Arm printed and powered",
      "status": "doing",
      "percent": 30,
      "note": "Shoulder servo mounted. Waiting on a 5 V supply."
    },
    {
      "id": "hex-v0",
      "title": "Stewart platform moves in six axes",
      "status": "todo",
      "percent": 0,
      "note": ""
    }
  ]
}
```

`status` is `todo`, `doing`, or `done`. `percent` is 0–100. `note` is one sentence Taedyn would actually say. The site shows `updated`, the title, the bar, and the note. No timesheets.

When a milestone flips to `done`, Taedyn updates this file in the same pull request that closes the issues, merges, and Pages republishes. That pull request is the entire report.

### Checklist

After the hardware plan is agreed:

1. Taedyn sends his GitHub username.
2. Taedyn verifies `@oregonstate.edu` on that account and applies for the Student Developer Pack.
3. JC invites that username (Write), or Taedyn invites JC, depending on who owns the repo.
4. Pages is on, publishing `main` `/docs`.
5. Four milestones exist. `progress.json` is committed with all of them at `todo`.
6. On each milestone, Taedyn opens one pull request: code or CAD, photos if he wants them on the site, `progress.json` bumped, issues closed. He merges it.
7. JC and Kasper look at the Pages URL.

That is the whole process.
