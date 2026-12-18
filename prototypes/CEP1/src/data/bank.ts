export type Difficulty = 'easy' | 'hard'

export type Topic = {
  id: string
  title: string
  difficulty: Difficulty
  question: string
  /** Narrower and simpler than the question — each one gives the student a smaller step. */
  followUps: [string, string]
  /** For the wizard only: what a strong answer names. Never read aloud. */
  listenFor: string
  /** Topics in the same set that a strong answer leads on to, best first. */
  related: string[]
}

export type Field = {
  id: string
  name: string
  /**
   * Two sets of equal shape — easy, easy, hard, hard, easy, hard — so either set
   * can run in either session. The array order is the fixed list for session A,
   * which stops after the first four; the last two give session B room to adapt.
   */
  sets: [Topic[], Topic[]]
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Easy', hard: 'Hard' }

export const FIELDS: Field[] = [
  {
    id: 'software',
    name: 'Software engineering',
    sets: [
      [
        {
          id: 'sw-branching',
          title: 'Branching',
          difficulty: 'easy',
          question:
            'Why do we work on branches at all? What goes wrong if everyone commits straight to main?',
          followUps: [
            'Imagine two people changing the same file at the same time with no branches. What happens?',
            'What is one downside of keeping a branch open for a long time?',
          ],
          listenFor:
            'Isolation of unfinished work, and a cost — merge conflicts, or branches drifting so far they become painful to integrate.',
          related: ['sw-review', 'sw-concurrency'],
        },
        {
          id: 'sw-tests',
          title: 'Kinds of tests',
          difficulty: 'easy',
          question:
            'What is the difference between a unit test and an integration test, and why keep both?',
          followUps: [
            'Take a login feature. What would a unit test check, and what would an integration test check?',
            'When a unit test fails, how much do you know about where the bug is?',
          ],
          listenFor:
            'Speed and precision of failure vs. realism; a unit test tells you where it broke, an integration test tells you that it broke in a real configuration.',
          related: ['sw-flaky', 'sw-review'],
        },
        {
          id: 'sw-debt',
          title: 'Shipping imperfect code',
          difficulty: 'hard',
          question: 'When is it right to ship code you know is badly written?',
          followUps: [
            'Can you give one situation where shipping it quickly is worth it?',
            'Once it is shipped, how does the team make sure it actually gets fixed?',
          ],
          listenFor:
            'A deliberate trade — learning speed or a deadline bought against future cost — plus how the debt gets paid back. "Never" and "whenever we are busy" are both weak.',
          related: ['sw-review', 'sw-tests'],
        },
        {
          id: 'sw-concurrency',
          title: 'Two writers, one record',
          difficulty: 'hard',
          question:
            'Two users press save at the same time on the same record. Walk me through what can go wrong, and how you would stop it.',
          followUps: [
            'If both saves simply write their own version, what does the first user lose?',
            'Suppose every record carried a version number. How could that help?',
          ],
          listenFor:
            'Lost update / last write wins, and a concrete mechanism — locking, version numbers, compare-and-set — with the cost that mechanism carries.',
          related: ['sw-flaky', 'sw-branching'],
        },
        {
          id: 'sw-review',
          title: 'Code review',
          difficulty: 'easy',
          question: 'What is a code review for? What does it catch that tests do not?',
          followUps: [
            "What would you look for first when reviewing someone else's change?",
            'What goes wrong when a team skips reviews because it is in a hurry?',
          ],
          listenFor:
            'Things tests cannot express — readability, design fit, naming, missing cases — plus knowledge sharing across the team.',
          related: ['sw-debt', 'sw-branching'],
        },
        {
          id: 'sw-flaky',
          title: 'Flaky tests',
          difficulty: 'hard',
          question:
            'A test passes most of the time but fails now and then, without any code change. What could cause that, and what would you do about it?',
          followUps: [
            'Can you name one thing in a test that might behave differently from one run to the next?',
            'Is it fine to just re-run the pipeline until it goes green? Why or why not?',
          ],
          listenFor:
            'A real cause — timing, test order, shared state, network, randomness — and that ignoring it costs trust: the team stops believing red builds.',
          related: ['sw-tests', 'sw-concurrency'],
        },
      ],
      [
        {
          id: 'sw-refactor',
          title: 'Refactoring',
          difficulty: 'easy',
          question:
            'What does refactoring mean, and how do you know you did not break anything while doing it?',
          followUps: [
            'Give an example of a small refactoring you might do.',
            'Why do tests matter so much before you start refactoring?',
          ],
          listenFor:
            'Changing the structure without changing the behaviour, with tests as the safety net that proves the behaviour stayed the same.',
          related: ['sw-monolith', 'sw-slow'],
        },
        {
          id: 'sw-requirements',
          title: 'Unclear requirements',
          difficulty: 'easy',
          question:
            "A client asks for 'a faster checkout'. What do you do before writing any code?",
          followUps: [
            'What questions would you ask the client?',
            'At the end, how would you know that checkout really is faster?',
          ],
          listenFor:
            'Clarifying what "faster" means to the client, and turning it into something measurable — an acceptance criterion or a target number.',
          related: ['sw-slow', 'sw-api'],
        },
        {
          id: 'sw-slow',
          title: 'A slow page',
          difficulty: 'hard',
          question:
            'Users say one page in your app has become slow. How do you find out why, step by step?',
          followUps: [
            'Where would you look first: the browser, the server, or the database?',
            'Why measure before you change anything?',
          ],
          listenFor:
            'Measure or profile first, narrow down the layer, change one thing at a time. Guessing and "add a cache" without evidence are weak.',
          related: ['sw-incident', 'sw-monolith'],
        },
        {
          id: 'sw-monolith',
          title: 'Splitting the monolith',
          difficulty: 'hard',
          question:
            'Your team wants to split a monolith into microservices. What do you gain, and what new problems do you take on?',
          followUps: [
            'What is one thing that gets easier when each part is its own service?',
            'What happens to a simple function call once it becomes a call over the network?',
          ],
          listenFor:
            'Independent deploys, scaling and ownership against network failures, latency, data split across services and more operations work.',
          related: ['sw-api', 'sw-incident'],
        },
        {
          id: 'sw-api',
          title: 'Changing an API',
          difficulty: 'easy',
          question:
            "Other teams use your API. Why can't you just rename a field whenever you feel like it?",
          followUps: [
            'What happens to a client that still sends the old field name?',
            'What is one way to make the change without breaking them?',
          ],
          listenFor:
            'The API is a contract, so a rename is a breaking change; versioning or a deprecation period with both names supported.',
          related: ['sw-monolith', 'sw-incident'],
        },
        {
          id: 'sw-incident',
          title: 'Production is down',
          difficulty: 'hard',
          question:
            'It is Friday evening and production is down. What do you do in the first hour, and what do you do the week after?',
          followUps: [
            'What comes first: finding the cause, or getting users back online?',
            'What is a post-mortem for?',
          ],
          listenFor:
            'Mitigate first — roll back, switch off the feature — then find the root cause; a blameless post-mortem that changes the system, not the person.',
          related: ['sw-slow', 'sw-api'],
        },
      ],
    ],
  },
  {
    id: 'robotics',
    name: 'Robotics',
    sets: [
      [
        {
          id: 'rb-sensors',
          title: 'Why more than one sensor',
          difficulty: 'easy',
          question:
            'Why does a robot need more than one kind of sensor? Give an example where one sensor on its own would fail.',
          followUps: [
            'What would a camera struggle with that a distance sensor would not?',
            'If two sensors disagree, how might the robot decide which one to trust?',
          ],
          listenFor:
            'Complementary failure modes — a camera in the dark, a lidar in fog, GPS indoors — not just "more data is better".',
          related: ['rb-drift', 'rb-safety'],
        },
        {
          id: 'rb-feedback',
          title: 'Feedback loops',
          difficulty: 'easy',
          question: 'What does a feedback loop do in a robot, and what happens without one?',
          followUps: [
            'Think of a thermostat. What does it measure, and what does it correct?',
            'What goes wrong if a motor simply runs for a fixed time instead?',
          ],
          listenFor:
            'Measuring the result and correcting toward a target; open loop only works when the world matches the model exactly.',
          related: ['rb-oscillate', 'rb-drift'],
        },
        {
          id: 'rb-drift',
          title: 'Odometry drift',
          difficulty: 'hard',
          question:
            'The wheel odometry says the robot has travelled ten metres, but it has actually travelled nine. How does that error behave over the next hour, and what do you do about it?',
          followUps: [
            'If the error is ten percent after one metre, what is it after a hundred metres?',
            'What could the robot look at to find out where it really is?',
          ],
          listenFor:
            'The error accumulates rather than staying constant, and some correction against an external reference — landmarks, loop closure, an absolute fix.',
          related: ['rb-sensors', 'rb-feedback'],
        },
        {
          id: 'rb-safety',
          title: 'Safe or finished',
          difficulty: 'hard',
          question:
            'Your robot has to choose between stopping safely and completing its task. How do you encode that priority, and who is responsible when it gets it wrong?',
          followUps: [
            'Should safety be one weight among many, or should it always come first? Why?',
            'If the robot injures someone, who should answer for it?',
          ],
          listenFor:
            'An explicit hierarchy rather than a tuned weight, and a real answer on responsibility — operator, integrator, the spec — not "the algorithm decided".',
          related: ['rb-sensors', 'rb-dof'],
        },
        {
          id: 'rb-dof',
          title: 'Degrees of freedom',
          difficulty: 'easy',
          question:
            "What does 'degrees of freedom' mean for a robot arm, and why not give every arm as many as possible?",
          followUps: [
            'Roughly how many does your own arm have, from the shoulder to the wrist?',
            'What gets harder as you add more joints?',
          ],
          listenFor:
            'Independent ways the arm can move, one per joint; more joints cost weight, money and control complexity.',
          related: ['rb-oscillate', 'rb-safety'],
        },
        {
          id: 'rb-oscillate',
          title: 'Overshoot',
          difficulty: 'hard',
          question:
            'You tune a controller, and the robot arm overshoots its target and wobbles back and forth. What is happening, and how do you fix it?',
          followUps: [
            'What happens if the controller reacts too strongly to the error?',
            'What does the derivative term in a PID controller do?',
          ],
          listenFor:
            'Gain too high or too little damping; lower the proportional gain or add derivative, traded against how quickly the arm responds.',
          related: ['rb-feedback', 'rb-dof'],
        },
      ],
      [
        {
          id: 'rb-motors',
          title: 'Choosing a motor',
          difficulty: 'easy',
          question:
            'What is the difference between a DC motor and a servo motor, and when would you pick each?',
          followUps: [
            'Which of the two knows its own position?',
            'For a wheel that just needs to spin, which one would you use?',
          ],
          listenFor:
            'A servo has position feedback built in and holds an angle; a DC motor spins continuously and is chosen for speed.',
          related: ['rb-humans', 'rb-battery'],
        },
        {
          id: 'rb-sim',
          title: 'Simulation',
          difficulty: 'easy',
          question:
            'Why test a robot in simulation before running it on real hardware? What can simulation not tell you?',
          followUps: [
            'What could go wrong if you tried a new walking gait on the real robot first?',
            'Name one thing in the real world that is hard to simulate.',
          ],
          listenFor:
            'Cheap, safe, fast iteration — and the reality gap: friction, sensor noise, contact, latency.',
          related: ['rb-learning', 'rb-path'],
        },
        {
          id: 'rb-path',
          title: 'Path planning',
          difficulty: 'hard',
          question:
            'A delivery robot has a map of a building. How does it plan a route, and what happens when a person steps into its path?',
          followUps: [
            'What does the robot need to know to choose the shortest route?',
            'Should it re-plan the whole route, or just steer around the person? Why?',
          ],
          listenFor:
            'A global plan over the map, such as a graph search, plus local avoidance or re-planning for obstacles that move.',
          related: ['rb-battery', 'rb-humans'],
        },
        {
          id: 'rb-learning',
          title: 'Learned or programmed',
          difficulty: 'hard',
          question:
            'When would you let a robot learn a behaviour from data instead of programming it by hand? What do you lose?',
          followUps: [
            'Give one task that is very hard to write rules for.',
            'If a learned behaviour fails, why is it harder to find out why?',
          ],
          listenFor:
            'Messy tasks such as grasping or perception suit learning; the cost is interpretability, guarantees, data and the gap between simulation and reality.',
          related: ['rb-sim', 'rb-humans'],
        },
        {
          id: 'rb-battery',
          title: 'Power budget',
          difficulty: 'easy',
          question:
            'Why is battery life such a hard limit for mobile robots? What uses the most energy?',
          followUps: [
            "What happens to the robot's range if you add a heavier sensor?",
            'How could a robot save energy while it is waiting?',
          ],
          listenFor:
            'Motors dominate the budget, so weight and range trade against each other; sleep modes and duty cycling while idle.',
          related: ['rb-path', 'rb-motors'],
        },
        {
          id: 'rb-humans',
          title: 'Working next to people',
          difficulty: 'hard',
          question:
            'A robot arm is taken out of its cage to work next to people on an assembly line. What has to change in its design?',
          followUps: [
            'What should the arm do when it touches a person?',
            'Why does speed matter so much here?',
          ],
          listenFor:
            'Force and speed limits, collision detection, sensing who is nearby; the energy of an impact grows with speed.',
          related: ['rb-motors', 'rb-learning'],
        },
      ],
    ],
  },
  {
    id: 'marketing',
    name: 'Marketing',
    sets: [
      [
        {
          id: 'mk-segments',
          title: 'Segments',
          difficulty: 'easy',
          question: 'What is a target segment, and why not simply market to everyone?',
          followUps: [
            'Pick a product you know. Who is its target customer?',
            'What happens to a message when you try to make it appeal to everyone?',
          ],
          listenFor:
            'A finite budget and message dilution — a message that speaks to everyone moves no one.',
          related: ['mk-ctr', 'mk-positioning'],
        },
        {
          id: 'mk-brand',
          title: 'Brand vs. performance',
          difficulty: 'easy',
          question:
            'What is the difference between a campaign that builds a brand and one that drives a sale this week? Why would a company fund both?',
          followUps: [
            'Give an example of an ad that is trying to sell something this week.',
            'Why is brand advertising harder to measure?',
          ],
          listenFor:
            'Different time horizons and different measurement; brand work is hard to attribute precisely, which is not the same as it not working.',
          related: ['mk-attribution', 'mk-positioning'],
        },
        {
          id: 'mk-attribution',
          title: 'Who gets the credit',
          difficulty: 'hard',
          question:
            'A customer sees your ad, searches for your brand by name, then buys. Which channel gets the credit — and why does the answer matter?',
          followUps: [
            'Which channel would a last-click model give the credit to here?',
            'If search gets all the credit, what happens to the ad budget next year?',
          ],
          listenFor:
            'Last click flatters search and starves the channel that created the demand — and budget follows attribution.',
          related: ['mk-brand', 'mk-ctr'],
        },
        {
          id: 'mk-ctr',
          title: "The metric moved, the money didn't",
          difficulty: 'hard',
          question:
            'Your campaign doubled click-through but sales did not move. What are the possible explanations, and how would you tell them apart?',
          followUps: [
            'Could the people clicking be the wrong people? How would you check?',
            'What would you look at on the page after the click?',
          ],
          listenFor:
            'At least two competing causes — wrong audience, broken landing page, clicks that were never going to convert — and a way to tell them apart.',
          related: ['mk-segments', 'mk-attribution'],
        },
        {
          id: 'mk-positioning',
          title: 'Positioning',
          difficulty: 'easy',
          question:
            "What does it mean to position a product, and why can't it be the cheapest and the most premium at the same time?",
          followUps: [
            'Name a brand and say in one sentence what it stands for.',
            'What happens to a premium brand that starts running big discounts?',
          ],
          listenFor:
            "A distinct place in the customer's mind relative to competitors, which forces trade-offs and needs consistency.",
          related: ['mk-pricecut', 'mk-segments'],
        },
        {
          id: 'mk-pricecut',
          title: 'The price cut',
          difficulty: 'hard',
          question:
            'Sales are falling, and your boss wants to cut the price by twenty percent. What would you want to know before agreeing?',
          followUps: [
            'How much more would you need to sell just to earn the same profit?',
            'What might a price cut do to how customers see the brand?',
          ],
          listenFor:
            'Whether price is actually the cause, the extra volume needed to keep the same margin, competitor reaction and the effect on brand perception.',
          related: ['mk-positioning', 'mk-brand'],
        },
      ],
      [
        {
          id: 'mk-funnel',
          title: 'The funnel',
          difficulty: 'easy',
          question: 'What is a marketing funnel, and why does it get narrower?',
          followUps: [
            'What are the stages between seeing an ad and buying?',
            'Where in the funnel would you expect to lose the most people?',
          ],
          listenFor:
            'Awareness, consideration, purchase, loyalty — people drop off at every stage, and each stage needs different tactics.',
          related: ['mk-abtest', 'mk-ltv'],
        },
        {
          id: 'mk-retention',
          title: 'Keeping customers',
          difficulty: 'easy',
          question:
            'Why do many companies say that keeping a customer is cheaper than winning a new one?',
          followUps: [
            'What does it cost to win a new customer?',
            'What is one thing a company can do to keep customers coming back?',
          ],
          listenFor:
            'Acquisition cost against repeat revenue and lifetime value, plus word of mouth from loyal customers.',
          related: ['mk-ltv', 'mk-crisis'],
        },
        {
          id: 'mk-abtest',
          title: 'An A/B test',
          difficulty: 'hard',
          question:
            'You test two versions of a landing page. Version B gets more sign-ups after one day. Can you trust that result? What would make you trust it?',
          followUps: [
            'Why might one day not be enough?',
            'What if version B was shown mostly to mobile users?',
          ],
          listenFor:
            'Sample size and significance, random assignment, day-of-week or novelty effects, one change at a time.',
          related: ['mk-funnel', 'mk-influencer'],
        },
        {
          id: 'mk-ltv',
          title: 'What a customer is worth',
          difficulty: 'hard',
          question:
            'How would you decide how much you can afford to spend to win one new customer?',
          followUps: [
            'How much is one customer worth to you over a year?',
            'Why does it matter how long customers stay?',
          ],
          listenFor:
            'Acquisition cost below lifetime value, using margin rather than revenue, with churn and payback time in the picture.',
          related: ['mk-retention', 'mk-funnel'],
        },
        {
          id: 'mk-influencer',
          title: 'Influencers',
          difficulty: 'easy',
          question: 'Why would a brand pay an influencer instead of buying ads directly?',
          followUps: [
            'What does a follower trust about an influencer that they do not trust about an ad?',
            'What is one risk for the brand?',
          ],
          listenFor:
            'Borrowed trust and a niche audience; risks such as a scandal, fake followers or disclosure rules.',
          related: ['mk-crisis', 'mk-abtest'],
        },
        {
          id: 'mk-crisis',
          title: 'A complaint goes viral',
          difficulty: 'hard',
          question:
            "A customer's angry post about your product goes viral. What do you do in the first day, and what do you avoid?",
          followUps: [
            'Should the company reply in public or in private?',
            'What happens if the company deletes the post or stays silent?',
          ],
          listenFor:
            'Respond quickly and publicly, acknowledge, resolve in private, fix the cause; avoid being defensive or deleting, which spreads it further.',
          related: ['mk-influencer', 'mk-retention'],
        },
      ],
    ],
  },
  {
    id: 'business',
    name: 'International business',
    sets: [
      [
        {
          id: 'ib-why',
          title: 'Why go abroad',
          difficulty: 'easy',
          question:
            'Why would an already profitable company expand into another country rather than grow at home?',
          followUps: [
            'What could stop a company from growing any further at home?',
            'What new costs does a company take on when it goes abroad?',
          ],
          listenFor:
            'A saturated home market, economies of scale or access to inputs — plus some acknowledgement that expansion is not free.',
          related: ['ib-currency', 'ib-culture'],
        },
        {
          id: 'ib-entry',
          title: 'How to enter',
          difficulty: 'easy',
          question:
            'What are the trade-offs between exporting, licensing to a local partner, and setting up your own subsidiary?',
          followUps: [
            'Which of those three gives the company the most control?',
            'And which one loses the least money if the market turns out to be bad?',
          ],
          listenFor:
            'The control and commitment ladder — more control costs more capital and more exposure if it fails.',
          related: ['ib-adapt', 'ib-supply'],
        },
        {
          id: 'ib-currency',
          title: 'Costs in one currency, revenue in another',
          difficulty: 'hard',
          question:
            'Your costs are in euros and your revenue is in dollars. What risk does that create, and how would you manage it?',
          followUps: [
            'If the dollar falls against the euro, what happens to your profit?',
            'Could you move some of your costs into dollars? How would that help?',
          ],
          listenFor:
            'Margin moves without volume changing, and a named response — hedging, matching costs to revenue currency, pricing clauses — with its cost.',
          related: ['ib-supply', 'ib-why'],
        },
        {
          id: 'ib-adapt',
          title: 'Standardise or adapt',
          difficulty: 'hard',
          question:
            'When should a company adapt its product for a local market, and when does adapting destroy the point of the brand?',
          followUps: [
            'Can you name a company that changes its product or menu in different countries?',
            'What should never change, no matter which country it is in?',
          ],
          listenFor:
            'A line between adapting delivery and adapting the promise, with an example on each side. "It depends on the market" alone is weak.',
          related: ['ib-culture', 'ib-entry'],
        },
        {
          id: 'ib-culture',
          title: 'Cultural distance',
          difficulty: 'easy',
          question:
            'Why can a business that works well at home fail in a country that looks similar on paper?',
          followUps: [
            'Give one example of a cultural difference that changes how people buy.',
            'How could a company find out about these differences before entering?',
          ],
          listenFor:
            'Informal norms — trust, negotiation, habits, language — that statistics miss; local partners or research to uncover them.',
          related: ['ib-adapt', 'ib-entry'],
        },
        {
          id: 'ib-supply',
          title: 'One supplier, one country',
          difficulty: 'hard',
          question:
            'Most of your parts come from a single country. What risks does that create, and what would you change?',
          followUps: [
            "What happened to many companies' supply chains during the pandemic?",
            'What does it cost to have a second supplier in another country?',
          ],
          listenFor:
            'Concentration risk — politics, tariffs, disasters, shipping — and diversification or nearshoring, with what that costs.',
          related: ['ib-currency', 'ib-why'],
        },
      ],
      [
        {
          id: 'ib-trade',
          title: 'Why trade at all',
          difficulty: 'easy',
          question:
            'Why do countries trade with each other at all, instead of making everything themselves?',
          followUps: [
            'What happens if a country tries to produce everything it needs on its own?',
            'Who inside a country can lose out from free trade?',
          ],
          listenFor:
            'Comparative advantage and specialisation, plus the groups that lose — workers and firms in exposed industries.',
          related: ['ib-tariffs', 'ib-political'],
        },
        {
          id: 'ib-tariffs',
          title: 'Tariffs',
          difficulty: 'easy',
          question: 'What is a tariff, and who actually ends up paying for it?',
          followUps: [
            'If imported phones get a tariff at the border, what happens to their price in the shop?',
            'Why would a government introduce one anyway?',
          ],
          listenFor:
            'A tax on imports that is mostly passed on to domestic buyers; governments use it for protection, revenue or leverage.',
          related: ['ib-transfer', 'ib-trade'],
        },
        {
          id: 'ib-transfer',
          title: 'Transfer pricing',
          difficulty: 'hard',
          question:
            'A company sells parts from its subsidiary in one country to its subsidiary in another. Why do tax authorities care about the price it sets?',
          followUps: [
            'If that internal price is set very high, what happens to the profit in each country?',
            'What price should it be, according to the rules?',
          ],
          listenFor:
            "Shifting profit into the lower-tax country, and the arm's-length principle — the price unrelated companies would agree.",
          related: ['ib-tariffs', 'ib-acquire'],
        },
        {
          id: 'ib-ethics',
          title: 'Lower standards abroad',
          difficulty: 'hard',
          question:
            "A supplier in another country follows local law, but its labour standards are much lower than at home. Is that the company's problem?",
          followUps: [
            'What happens to the brand if a newspaper finds out?',
            'What could the company actually require from its suppliers?',
          ],
          listenFor:
            'Legal is not the same as acceptable; reputational and growing legal due-diligence duties, plus audits or a supplier code — and what they cost.',
          related: ['ib-acquire', 'ib-political'],
        },
        {
          id: 'ib-acquire',
          title: 'Buying a local company',
          difficulty: 'easy',
          question:
            'Why might a company enter a new market by buying a local company instead of starting from zero?',
          followUps: [
            'What does the local company already have that is hard to build?',
            'What can go wrong after the purchase?',
          ],
          listenFor:
            'Speed, existing customers, brand, licences and staff; the risks are integration, culture clash and overpaying.',
          related: ['ib-political', 'ib-ethics'],
        },
        {
          id: 'ib-political',
          title: 'Political risk',
          difficulty: 'hard',
          question:
            'You are planning a factory in a country where the government could change suddenly. What could go wrong, and how do you protect the investment?',
          followUps: [
            'What could a new government do to a foreign-owned factory?',
            'What kinds of insurance or agreements exist for this?',
          ],
          listenFor:
            'Expropriation, changed contracts, currency controls; political-risk insurance, investment treaties, local partners, investing in stages.',
          related: ['ib-trade', 'ib-ethics'],
        },
      ],
    ],
  },
  {
    id: 'law',
    name: 'International law',
    sets: [
      [
        {
          id: 'il-sources',
          title: 'Where it comes from',
          difficulty: 'easy',
          question:
            'Where does international law actually come from, if there is no world parliament?',
          followUps: [
            'If no parliament makes the rules, who does?',
            'Why would a state agree to be bound at all?',
          ],
          listenFor: 'Treaties and custom as the primary sources, and consent as the thing doing the work.',
          related: ['il-enforcement', 'il-sovereignty'],
        },
        {
          id: 'il-treaty-custom',
          title: 'Treaty or custom',
          difficulty: 'easy',
          question:
            'What is the difference between an obligation under a treaty and one under customary international law?',
          followUps: [
            'Can a state be bound by a rule it never signed?',
            'What two things do you need to show that a custom exists?',
          ],
          listenFor:
            'Who is bound and how — signatories by agreement, versus states generally through practice plus a sense of legal obligation.',
          related: ['il-enforcement', 'il-self-defence'],
        },
        {
          id: 'il-enforcement',
          title: 'When a state refuses',
          difficulty: 'hard',
          question:
            'A state breaks international law and refuses to comply. What actually happens — and is it still law if nobody can force it?',
          followUps: [
            'What can other states do in response, short of using force?',
            'Does a rule stop being law because it is sometimes broken?',
          ],
          listenFor:
            'Real consequences short of force — countermeasures, reputation, reciprocity, treaty suspension — and an argued position on enforceability.',
          related: ['il-sovereignty', 'il-sources'],
        },
        {
          id: 'il-jurisdiction',
          title: 'Harm across a border',
          difficulty: 'hard',
          question:
            'A company headquartered in one country causes harm in another through a local subsidiary. Which court can hear the case, and on what basis?',
          followUps: [
            'Where did the harm happen, and where is the parent company?',
            'Why is it hard to hold the parent responsible for what its subsidiary did?',
          ],
          listenFor:
            "A jurisdictional hook — territory, nationality, the parent's own conduct — and separate legal personality standing in the way.",
          related: ['il-sovereignty', 'il-treaty-custom'],
        },
        {
          id: 'il-sovereignty',
          title: 'Sovereignty',
          difficulty: 'easy',
          question:
            'What does it mean that states are sovereign, and how does that limit what international law can do?',
          followUps: [
            "Can one state's courts put another state on trial?",
            'Why does consent matter so much?',
          ],
          listenFor:
            'Legal equality of states, non-intervention and state immunity; international law binds mainly through consent.',
          related: ['il-jurisdiction', 'il-self-defence'],
        },
        {
          id: 'il-self-defence',
          title: 'Using force',
          difficulty: 'hard',
          question: 'When may a state lawfully use force against another state?',
          followUps: [
            'What does the UN Charter say about using force in general?',
            'Can a state strike first because it expects to be attacked?',
          ],
          listenFor:
            'A general ban, with two exceptions — self-defence against an armed attack and Security Council authorisation — limited by necessity and proportionality. Striking first is contested.',
          related: ['il-treaty-custom', 'il-enforcement'],
        },
      ],
      [
        {
          id: 'il-security-council',
          title: 'The Security Council',
          difficulty: 'easy',
          question: 'What does the UN Security Council do, and why is the veto controversial?',
          followUps: [
            'Who has a veto?',
            'What happens when one permanent member disagrees with all the others?',
          ],
          listenFor:
            'Binding decisions on peace and security; five permanent members with a veto, which can block action whenever their own interests are involved.',
          related: ['il-icc', 'il-human-rights'],
        },
        {
          id: 'il-icj',
          title: 'The World Court',
          difficulty: 'easy',
          question:
            'Who can bring a case to the International Court of Justice, and can it hear a case against a state that does not agree?',
          followUps: [
            'Can a private person sue a state there?',
            "How does a state accept the court's jurisdiction?",
          ],
          listenFor:
            'Only states can be parties, and the court needs consent — a special agreement, a treaty clause or an optional declaration.',
          related: ['il-climate', 'il-immunity'],
        },
        {
          id: 'il-human-rights',
          title: 'Rights vs. sovereignty',
          difficulty: 'hard',
          question:
            'Human rights treaties tell states how to treat their own citizens. How does that fit with the idea that states are sovereign?',
          followUps: [
            'When a state signs a human rights treaty, who is it making the promise to?',
            'What happens when a state breaks one?',
          ],
          listenFor:
            'Sovereignty is exercised by consenting; obligations owed to everyone; monitoring bodies and regional courts with limited enforcement.',
          related: ['il-icc', 'il-security-council'],
        },
        {
          id: 'il-icc',
          title: 'The International Criminal Court',
          difficulty: 'hard',
          question:
            'Why can the International Criminal Court prosecute individuals, when most of international law is about states? And why do some states refuse to join?',
          followUps: [
            'What kinds of crimes does it deal with?',
            'What happens if a state simply does not arrest a suspect?',
          ],
          listenFor:
            'Individual responsibility for the gravest crimes, complementarity with national courts, dependence on state cooperation, and sovereignty concerns.',
          related: ['il-human-rights', 'il-immunity'],
        },
        {
          id: 'il-immunity',
          title: 'Diplomatic immunity',
          difficulty: 'easy',
          question:
            'Why do diplomats have immunity from the courts of the country they work in?',
          followUps: [
            'What could happen to diplomats if they had no immunity?',
            'What can the host state do if a diplomat commits a crime?',
          ],
          listenFor:
            'So they can do their job without pressure, kept up by reciprocity; the host can expel them, or the sending state can waive immunity.',
          related: ['il-icj', 'il-icc'],
        },
        {
          id: 'il-climate',
          title: 'Climate harm',
          difficulty: 'hard',
          question:
            "A small island state is losing land to rising seas caused mostly by other countries' emissions. Can international law help it, and how?",
          followUps: [
            'Is there a treaty that limits emissions?',
            'What would the island state have to prove in court?',
          ],
          listenFor:
            'Paris Agreement duties with weak enforcement, the no-harm principle and due diligence, the causation problem, and recent advisory opinions.',
          related: ['il-icj', 'il-security-council'],
        },
      ],
    ],
  },
  {
    id: 'population',
    name: 'Population studies',
    sets: [
      [
        {
          id: 'pop-pyramid',
          title: 'Population pyramids',
          difficulty: 'easy',
          question:
            'What does a population pyramid show, and what does a wide base versus a narrow base tell you about a country?',
          followUps: [
            'If the base of a pyramid is narrower than the bars above it, what has been happening to births?',
            'What does a bulge in the middle of a pyramid usually point to?',
          ],
          listenFor:
            'Age and sex structure. A wide base means high fertility and a young population, a narrow one falling fertility and ageing; bulges point to baby booms, wars or migration.',
          related: ['pop-ageing', 'pop-transition'],
        },
        {
          id: 'pop-tfr',
          title: 'Fertility rate',
          difficulty: 'easy',
          question: 'What is the total fertility rate, and why is about 2.1 called replacement level?',
          followUps: [
            'If two children replace two parents, why is replacement level not exactly 2?',
            'Why is replacement level higher in countries where many children die young?',
          ],
          listenFor:
            'The average number of children per woman over her lifetime at current age-specific rates; 2.1 replaces both parents, plus a little for deaths before reproductive age and for more boys being born than girls.',
          related: ['pop-transition', 'pop-momentum'],
        },
        {
          id: 'pop-transition',
          title: 'Demographic transition',
          difficulty: 'hard',
          question:
            'Explain the demographic transition model. What happens to birth and death rates in each stage, and why?',
          followUps: [
            'In which stage does the population grow fastest, and why?',
            'Why do death rates usually fall before birth rates do?',
          ],
          listenFor:
            "Both high, then deaths fall (sanitation, medicine, food), births fall later (urbanisation, women's education, contraception, fewer child deaths), then both low; fastest growth in the middle stages, and possibly a later stage below replacement.",
          related: ['pop-tfr', 'pop-pyramid'],
        },
        {
          id: 'pop-momentum',
          title: 'Population momentum',
          difficulty: 'hard',
          question:
            'Why can a population keep growing for decades after fertility has fallen below replacement level?',
          followUps: [
            'Picture a pyramid with a very wide base. What happens when those children reach their twenties?',
            'Is it the number of children per woman, or the number of women, that keeps the growth going here?',
          ],
          listenFor:
            'A young age structure: large cohorts reach reproductive age, so births still exceed deaths even at low fertility, until those cohorts grow old.',
          related: ['pop-pyramid', 'pop-tfr'],
        },
        {
          id: 'pop-ageing',
          title: 'Dependency ratio',
          difficulty: 'easy',
          question: 'What is the old-age dependency ratio, and why do governments worry when it rises?',
          followUps: [
            'Which age groups are compared in this ratio?',
            'Which public systems feel the pressure first?',
          ],
          listenFor:
            'People aged 65 and over per person of working age (15–64); pressure on pensions, healthcare and the labour supply, met by a later retirement age, migration or higher productivity.',
          related: ['pop-pyramid', 'pop-momentum'],
        },
        {
          id: 'pop-standardize',
          title: 'Age standardisation',
          difficulty: 'hard',
          question:
            'Country A has a higher crude death rate than country B, yet its people are healthier. How is that possible, and how would you compare the two fairly?',
          followUps: [
            'How might the age structures of the two countries differ?',
            'What does age standardisation do with the death rates?',
          ],
          listenFor:
            'The crude rate depends on age structure — an older population has more deaths. Apply each country’s age-specific rates to one standard population, or compare life expectancy instead.',
          related: ['pop-ageing', 'pop-transition'],
        },
      ],
      [
        {
          id: 'pop-census',
          title: 'Census and surveys',
          difficulty: 'easy',
          question:
            'What is the difference between a census and a sample survey, and why would a country still run a census?',
          followUps: ['Which of the two counts everyone?', 'What is one weakness of a census?'],
          listenFor:
            'A full count versus a sample. A census gives counts for small areas and a frame for later samples, and has legal and political uses; it is costly, infrequent and misses people. Population registers are an alternative.',
          related: ['pop-migration', 'pop-cohort'],
        },
        {
          id: 'pop-lifeexp',
          title: 'Life expectancy',
          difficulty: 'easy',
          question:
            'What does life expectancy at birth measure? Does a life expectancy of 40 mean that most people died at 40?',
          followUps: [
            'How would a lot of deaths among babies affect the average?',
            'Why is life expectancy at age 65 sometimes more useful?',
          ],
          listenFor:
            'The average years a newborn would live if current death rates at each age stayed the same. Low historical values were driven by deaths of infants and children, not by most people dying at 40.',
          related: ['pop-epi', 'pop-cohort'],
        },
        {
          id: 'pop-cohort',
          title: 'Period and cohort',
          difficulty: 'hard',
          question:
            'What is the difference between a period measure and a cohort measure? Give an example where the two tell different stories.',
          followUps: [
            'Suppose women start having children later but end up with the same number. What happens to the fertility rate in the years of the shift?',
            'What does it mean to follow a cohort?',
          ],
          listenFor:
            'Period looks at one calendar year across all ages, cohort follows one birth group through life. Postponing births lowers the period fertility rate for a while, even though completed cohort fertility stays the same.',
          related: ['pop-lifeexp', 'pop-census'],
        },
        {
          id: 'pop-migration',
          title: 'Why people migrate',
          difficulty: 'hard',
          question:
            'What drives international migration? Explain push and pull factors, and one limitation of that model.',
          followUps: [
            'Name one push factor and one pull factor.',
            'Why do the poorest people usually not migrate the farthest?',
          ],
          listenFor:
            'Push: conflict, poverty, unemployment. Pull: wages, safety, family networks. The model ignores the cost of moving, networks and policy, and the migration hump — emigration first rises as a country develops.',
          related: ['pop-census', 'pop-urban'],
        },
        {
          id: 'pop-urban',
          title: 'Urbanisation',
          difficulty: 'easy',
          question:
            'Why do most countries urbanise as they develop, and what problems can fast urbanisation cause?',
          followUps: [
            'What pulls people from villages to cities?',
            'What happens when a city grows faster than its housing and services?',
          ],
          listenFor:
            'Migration from rural areas for jobs and services, plus natural growth in the cities; informal settlements, overloaded infrastructure, pollution, and emptying rural areas.',
          related: ['pop-migration', 'pop-epi'],
        },
        {
          id: 'pop-epi',
          title: 'Epidemiological transition',
          difficulty: 'hard',
          question:
            'What is the epidemiological transition, and how is it connected to the demographic transition?',
          followUps: [
            'Which causes of death dominated in the past, and which dominate in rich countries today?',
            'How does this change the age at which most people die?',
          ],
          listenFor:
            'A shift from infectious disease and famine to chronic disease such as heart disease and cancer, so deaths move to old age; this fall in mortality is what starts the demographic transition. Some countries carry both burdens at once.',
          related: ['pop-lifeexp', 'pop-urban'],
        },
      ],
    ],
  },
]

export function fieldById(id: string | null | undefined): Field | undefined {
  return FIELDS.find((field) => field.id === id)
}
