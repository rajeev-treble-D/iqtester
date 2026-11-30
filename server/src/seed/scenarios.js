import { textOption as t } from './shapes.js';

/**
 * Scenario questions for the Strategic Thinking and Root Cause Analysis
 * quizzes: a short situation, one question, four options.
 *
 * Same authoring rule as the rest of the bank: exactly one defensible answer.
 * Where a number decides it, the working is in a comment above the item. The
 * first option listed is the correct one (build() in questions.js rotates ids).
 */

const scenario = (category) => (key, difficulty, text, body, answer, wrong) => ({
  key,
  category,
  difficulty,
  prompt: { kind: 'text', text, body },
  options: [t(answer), ...wrong.map(t)],
});

/* ------------------------------------------------------------ strategic thinking */

const strategy = scenario('strategy');

export const STRATEGY = [
  strategy(
    'strategy-revision-plan',
    1,
    'Which plan is the strongest?',
    'You have a test in five days and four chapters to revise.',
    'Revise one chapter a day and keep the last day for practice',
    [
      'Revise everything the night before so it stays fresh',
      'Start with the easiest chapter and see how far you get',
      'Wait until you feel ready to begin',
    ],
  ),
  strategy(
    'strategy-hike-rain',
    1,
    'What is the best way to prepare?',
    'You are going on a day hike. The forecast gives an even chance of rain.',
    'Pack a light raincoat and go',
    [
      'Take nothing extra, since half the time it will stay dry',
      'Cancel, since any chance of rain is too much',
      'Carry a heavy tent in case you have to stay overnight',
    ],
  ),
  strategy(
    'strategy-roof-or-sale',
    2,
    'Which choice is stronger in the long run?',
    'A shop owner has enough savings for one thing: a sale that brings a one-time rush of customers, or repairing a leaking roof that keeps damaging stock.',
    'Repair the roof, because the damage will keep costing money',
    [
      'Run the sale, because money now is certain',
      'Split the savings, so that neither job gets finished',
      'Wait until the roof fails completely',
    ],
  ),
  strategy(
    'strategy-first-step',
    2,
    'What should the team do first?',
    'Your team has four weeks to deliver a project.',
    'Agree on the goal and split the work into tasks with dates',
    [
      'Start building straight away to save time',
      'Design the cover page of the final report',
      'Wait a week to see who is free',
    ],
  ),
  strategy(
    'strategy-backup-hall',
    2,
    'Which backup plan protects the event best against bad weather?',
    'You are organising an outdoor event for 200 people.',
    'Reserve a covered hall nearby that you can switch to',
    ['Print extra posters', 'Order twice as much food', 'Start the event one hour earlier'],
  ),
  // End of round 1: B = 100. Round 2: 200. Round 3: 300, level with A. Round 4: 400, ahead.
  strategy(
    'strategy-upgrade-payback',
    3,
    'From the end of which round is upgrade B ahead of upgrade A?',
    'In a strategy game you can buy one upgrade. Upgrade A gives 300 coins at once. Upgrade B gives 100 coins at the end of every round.',
    'Round 4',
    ['Round 2', 'Round 3', 'It is never ahead'],
  ),
  // 8:00 bus: arrives 8:30, or 8:40 if late; platform by 8:45 at worst. Safe.
  // 8:20 bus: arrives 8:50, or 9:00 if late; platform at 9:05. Not safe.
  strategy(
    'strategy-latest-bus',
    3,
    'Which is the latest bus you can take and be sure of catching the train?',
    'Your train leaves at 9:00. Buses to the station leave at 7:40, 8:00, 8:20 and 8:40 and take 30 minutes, but a bus is sometimes 10 minutes late. From the bus stop you need 5 minutes to reach the platform.',
    'The 8:00 bus',
    ['The 7:40 bus', 'The 8:20 bus', 'The 8:40 bus'],
  ),
  // X: half of 50 = 25 a year on average. Y: 30 every year. Y is ahead by 5.
  strategy(
    'strategy-crop-average',
    3,
    'Over many years, which crop earns more on average?',
    'A farmer can plant one crop. Crop X earns 50 in a normal year and nothing in a dry year. Crop Y earns 30 in any year. One year in two is dry.',
    'Crop Y, by 5 a year',
    ['Crop X, by 20 a year', 'Crop X, by 5 a year', 'They earn the same'],
  ),
  // A (2 days), then B (3) and C (1) side by side until day 5, then D (2): 7 days.
  strategy(
    'strategy-task-order',
    4,
    'What is the shortest time in which everything can be finished?',
    'A project has four tasks. A takes 2 days. B takes 3 days and C takes 1 day; both can only start once A is done. D takes 2 days and can only start once B and C are done. Two people are available, so two tasks can run at the same time.',
    '7 days',
    ['5 days', '6 days', '8 days'],
  ),
  strategy(
    'strategy-sunk-cost',
    4,
    'What is the best decision, and why?',
    'You have spent three months on a project. It needs three more months and should then earn 50. A different project would take the same three months and should earn 80. You can only do one.',
    'Switch: the months already spent are gone either way, so compare only what lies ahead',
    [
      'Continue: otherwise three months of work are wasted',
      'Continue: six months of work must be worth more than three',
      'Switch: a new project is always more motivating',
    ],
  ),
  // Leave the other player a multiple of 4. From 10, take 2 to leave 8.
  strategy(
    'strategy-sticks',
    5,
    'How many sticks should you take first to be sure of winning?',
    'Two players take turns removing 1, 2 or 3 sticks from a pile. Whoever takes the last stick wins. There are 10 sticks and you go first.',
    '2 sticks',
    ['1 stick', '3 sticks', 'No first move makes a win certain'],
  ),
  // Only B can never exceed 50. Averages (A 45, C 41.25, B 45) are a distraction.
  strategy(
    'strategy-route-limit',
    5,
    'Which route should you take?',
    'You must arrive within 50 minutes; being later than that is not acceptable. Route A takes 30 minutes, or 90 in a traffic jam. Route B always takes 45. Route C takes 35, or 60 in a jam. There is a jam on one day in four, and you cannot know in advance.',
    'Route B, the only one that can never break the limit',
    [
      'Route A, the fastest on a normal day',
      'Route C, the lowest average time',
      'A or C, since a jam is unlikely',
    ],
  ),

  /* -------- level 1 */
  strategy(
    'strategy-pack-tonight',
    1,
    'What is the best way to avoid being late?',
    'You have to catch an early bus tomorrow, and mornings are always a rush for you.',
    'Pack your bag and lay out your clothes tonight',
    [
      'Set the alarm for the usual time and hope it goes well',
      'Pack in the morning, when you are fresh',
      'Decide in the morning whether to take the bus at all',
    ],
  ),
  strategy(
    'strategy-save-weekly',
    1,
    'Which plan gets you the bicycle soonest?',
    'You want a bicycle that costs 1,200. You receive 100 every week.',
    'Save the whole 100 every week',
    [
      'Save 50 a week and spend 50',
      'Spend it for now and start saving later',
      'Save only in weeks when nothing else comes up',
    ],
  ),
  strategy(
    'strategy-hard-task-first',
    1,
    'Which order makes the best use of your energy?',
    'You have three pieces of homework for tomorrow: one long and hard, two short and easy. You think most clearly at the start of the evening.',
    'The hard one first, then the two easy ones',
    [
      'The easy ones first, the hard one when you are tired',
      'A little of each, switching every five minutes',
      'Whichever book happens to be on top',
    ],
  ),
  strategy(
    'strategy-leave-margin',
    1,
    'When is the most sensible time to leave home?',
    'A film starts at 6:00. The trip to the cinema usually takes 30 minutes, and you still have to buy a ticket there.',
    '5:15, which leaves time for the trip and the ticket',
    ['5:30, exactly the travel time', '5:45', '6:00, when the film starts'],
  ),
  strategy(
    'strategy-one-goal',
    1,
    'What is the most sensible approach?',
    'You want to learn the guitar and also get much better at football this year. You only have time to practise one of them properly.',
    'Choose one to focus on now and plan the other for later',
    [
      'Do neither until you have more time',
      'Switch between them each week without a plan',
      'Give each half the time and expect full progress in both',
    ],
  ),
  strategy(
    'strategy-packing-list',
    1,
    'Which habit best prevents leaving something important behind?',
    'You are packing for a three-day school trip.',
    'Write a list and tick items off as you pack them',
    [
      'Pack quickly so there is more time to rest',
      'Pack on the morning of the trip from memory',
      'Ask a friend what they brought once you arrive',
    ],
  ),

  /* -------- level 2 */
  strategy(
    'strategy-spread-study',
    2,
    'Which plan is likely to give the best result?',
    'An exam is ten days away. You can give it ten hours of study in total.',
    'One hour a day for ten days',
    [
      'All ten hours on the last day',
      'Five hours on each of the first two days, then nothing',
      'No plan: study when you feel like it',
    ],
  ),
  // Over three years: three pairs at 40 = 120, against one pair at 60.
  strategy(
    'strategy-shoes-three-years',
    2,
    'Which pair costs less over three years?',
    'One pair of shoes costs 40 and lasts one year. Another costs 60 and lasts three years.',
    'The pair at 60: 60 against 120',
    ['The pair at 40: 40 against 60', 'They cost the same', 'It cannot be worked out from this'],
  ),
  strategy(
    'strategy-group-tickets',
    2,
    'What is the best plan?',
    'Six friends want to sit together at a popular show. Tickets go on sale on Monday and usually sell out by Wednesday.',
    'Agree on a date and buy all six tickets on Monday',
    [
      'Let everyone buy their own ticket when they have time',
      'Wait until Thursday to see who can come',
      'Buy three on Monday and three the week after',
    ],
  ),
  // A (1 hour, due today) and C (2 hours, due tomorrow) fill the three hours; B can wait.
  strategy(
    'strategy-nearest-deadlines',
    2,
    'What is the best use of today?',
    'You have three hours today. Task A is due today and takes 1 hour. Task B is due in a week and takes 3 hours. Task C is due tomorrow and takes 2 hours.',
    'Finish A, then do C',
    ['Do B, because it is the biggest', 'Start all three and finish none', 'Do C, then start B'],
  ),
  strategy(
    'strategy-ask-early',
    2,
    'What should you do?',
    'Halfway through a project you realise you do not understand one of the requirements. The deadline is two weeks away.',
    'Ask for an explanation now, before doing more work',
    [
      'Guess, and find out when it is marked',
      'Wait until the day before the deadline to ask',
      'Leave that part out',
    ],
  ),
  strategy(
    'strategy-rehearse-talk',
    2,
    'Which preparation helps most?',
    'You have to give a five-minute talk next week.',
    'Practise it aloud several times with a timer',
    [
      'Read your notes silently once the night before',
      'Add more slides so there is plenty to say',
      'Learn only the first sentence by heart',
    ],
  ),
  strategy(
    'strategy-festival-stock',
    2,
    'How many sandwiches should the owner prepare?',
    'A stall sells 40 sandwiches on a normal day and about 80 on a festival day. Unsold sandwiches are thrown away. Tomorrow is a festival day.',
    'About 80',
    ['40, as usual', '200, to be safe', 'None until customers arrive'],
  ),
  strategy(
    'strategy-paint-order',
    2,
    'Which order works?',
    'To paint a room you have four jobs: (1) paint the walls, (2) cover the furniture, (3) buy the paint, (4) take the covers off.',
    '3, 2, 1, 4',
    ['1, 2, 3, 4', '2, 1, 3, 4', '3, 1, 2, 4'],
  ),
  strategy(
    'strategy-backup-college',
    2,
    'Why is applying to all three a sound plan?',
    'You apply to three colleges. Your first choice accepts 1 applicant in 10, the second 1 in 2, and the third almost everyone.',
    'It keeps a realistic backup if the first choice says no',
    [
      "It raises the first choice's chance of accepting you",
      'Colleges prefer students who apply everywhere',
      'It guarantees a place at the first choice',
    ],
  ),
  strategy(
    'strategy-pay-per-hour',
    2,
    'What should you find out before choosing?',
    'You are offered two summer jobs. One pays 20% more in total than the other, but you do not know the hours of either.',
    'The hours, because pay per hour is what you can compare',
    ['Nothing: take the one that pays more', 'Which one your friend chose', 'Which office has the nicer name'],
  ),

  /* -------- level 3 */
  strategy(
    'strategy-slowest-step',
    3,
    'Where would one extra person raise output the most?',
    'A team makes posters in three steps. Design handles 10 posters an hour, printing 4 an hour and folding 12 an hour.',
    'Printing, the slowest step',
    ['Design', 'Folding', 'It makes no difference where'],
  ),
  // Each shirt brings in 15 - 5 = 10 towards the 200 set-up cost: 200 / 10 = 20.
  strategy(
    'strategy-break-even',
    3,
    'How many shirts must you sell to cover your costs?',
    'Printing T-shirts costs 200 to set up, plus 5 for every shirt. You sell each shirt for 15.',
    '20',
    ['10', '14', '40'],
  ),
  // In one hour Asha paints 1/6 of the fence and Ben 1/3: half of it between them. Two hours.
  strategy(
    'strategy-work-together',
    3,
    'How long do they take together?',
    'Painting a fence takes Asha 6 hours alone and Ben 3 hours alone. They paint it together, each at their usual speed.',
    '2 hours',
    ['3 hours', '4 and a half hours', '9 hours'],
  ),
  // Plan B per week: 10, 20, 40, 80, 160. Week 5 is the first above 100.
  strategy(
    'strategy-doubling-reward',
    3,
    'In which week does plan B first give more points for that one week than plan A does?',
    'Plan A gives 100 points every week. Plan B gives 10 points in week 1, and each week after that it gives double the week before.',
    'Week 5',
    ['Week 3', 'Week 4', 'Week 10'],
  ),
  strategy(
    'strategy-closing-time',
    3,
    'What should you do first?',
    'You are baking for a sale tomorrow morning. It is 5 pm. The only shop selling your one missing ingredient closes at 6 pm. You also have to clean the kitchen and print labels.',
    'Buy the ingredient, the only job with a closing time',
    ['Clean the kitchen', 'Print the labels', 'Start baking without the ingredient'],
  ),
  strategy(
    'strategy-small-trial',
    3,
    'What is the wisest first step?',
    'You want to sell a new snack at school and plan to make 500. Nobody has tasted it yet.',
    'Make 30 first and see how they sell',
    ['Make all 500, so each one costs less to make', 'Make 1,000 in case it is popular', 'Ask one friend, then make 500'],
  ),
  // Mix 10, rise 60 (clean up during the rise), bake 30: 100 minutes.
  strategy(
    'strategy-bread-timing',
    3,
    'Working alone, what is the shortest time to have the bread baked and the kitchen clean?',
    'Mixing the dough takes 10 minutes. It then rises for 60 minutes without any work from you. Baking takes 30 minutes. Cleaning up takes 15 minutes and can be done at any point.',
    '100 minutes',
    ['85 minutes', '90 minutes', '115 minutes'],
  ),
  // Only 4-3-3 leaves no bridge with fewer than 3.
  strategy(
    'strategy-three-bridges',
    3,
    'Which way of placing your soldiers is sure to hold all three bridges?',
    'In a game you defend three bridges with 10 soldiers. The enemy attacks the bridge with the fewest defenders. A bridge holds only if it has at least 3 defenders.',
    '4, 3 and 3',
    ['8, 1 and 1', '5, 5 and 0', '6, 2 and 2'],
  ),
  strategy(
    'strategy-costly-loan',
    3,
    'What is the best move?',
    'You owe a friend 100 and have agreed to add 10 for every month it stays unpaid. You also have 100 in savings that earn 1 a month.',
    'Repay the loan now: it costs far more than the savings earn',
    [
      'Keep the savings: 1 a month is free money',
      'Repay half, so that both amounts feel smaller',
      'Wait a year and then decide',
    ],
  ),
  // Burner 1: A (30). Burner 2: B then C (20 + 10 = 30).
  strategy(
    'strategy-two-burners',
    3,
    'What is the shortest time in which all three dishes can be ready?',
    'You cook three dishes on a stove with two burners. Dish A needs a burner for 30 minutes, dish B for 20 and dish C for 10.',
    '30 minutes',
    ['20 minutes', '40 minutes', '60 minutes'],
  ),
  strategy(
    'strategy-cut-and-choose',
    3,
    'Which rule gives both of them a reason to be fair, with nobody else involved?',
    'A brother and sister have to share one cake.',
    'One cuts the cake, the other chooses a piece first',
    [
      'The older one cuts and also chooses first',
      'Each takes as much as they can',
      'They toss a coin for the whole cake',
    ],
  ),

  /* -------- level 4 */
  // Waiting: 2 times in 3 you pay 45, 1 time in 3 you pay 90. (45 + 45 + 90) / 3 = 60.
  strategy(
    'strategy-wait-for-sale',
    4,
    'On average, how does waiting compare with buying today?',
    'A game costs 60 today. Next month it will cost 45. But there is a 1-in-3 chance that it sells out first, and then you would have to pay 90 somewhere else.',
    'It costs the same on average, but with a risk',
    ['It costs 15 less on average', 'It costs 15 more on average', 'It costs 30 more on average'],
  ),
  // Back from Friday 5 pm: printing 2 h -> 3 pm; corrections 3 h -> 12 noon; check 24 h -> Thursday 12 noon.
  strategy(
    'strategy-work-backwards',
    4,
    'By when must the full draft be finished at the latest?',
    'A report is due on Friday at 5 pm. Once the draft is finished, a friend needs 24 hours to check it. Corrections then take 3 hours, and printing takes 2 hours.',
    'Thursday at 12 noon',
    ['Friday at 12 noon', 'Thursday at 5 pm', 'Friday at 3 pm'],
  ),
  // Not refundable: 80 whatever happens. Refundable: 100 half the time, nothing otherwise = 50 on average.
  strategy(
    'strategy-refundable-ticket',
    4,
    'Which ticket costs less on average, and by how much?',
    'A ticket that cannot be refunded costs 80. A fully refundable one costs 100. There is a 1-in-2 chance that your plans change and you cannot go.',
    'The refundable one, by 30',
    ['The one that cannot be refunded, by 20', 'They cost the same on average', 'The refundable one, by 10'],
  ),
  // Now: 10 tables x 2 sittings = 20 groups. 40-minute meals: 3 sittings = 30. Two more tables: 12 x 2 = 24.
  strategy(
    'strategy-cafe-lunch',
    4,
    'Which change lets the cafe serve the most extra groups at lunch?',
    'A cafe has 10 tables. A meal takes one hour. Between 12 and 2, 30 groups want a table. They arrive steadily through the two hours, and a group that cannot be seated leaves.',
    'Faster service, so that a meal takes 40 minutes',
    ['Two more tables', 'A bigger sign outside', 'A longer menu'],
  ),
  strategy(
    'strategy-phone-ban',
    4,
    'Which question should have been asked before making the rule?',
    'A school bans phones to improve concentration. Students start hiding phones under their desks, and teachers now spend lesson time searching for them.',
    'How will students react to the rule, and what will that cost?',
    [
      'How many phones are there in the school?',
      'Which brand of phone is most common?',
      'Can the rule be printed on bigger posters?',
    ],
  ),
  // Stove + camera + food: 4 + 3 + 3 = 10 kg, value 7 + 5 + 6 = 18. Tent + stove: 16. Tent + food: 15.
  // Tent + camera + food weighs 12 kg and does not fit.
  strategy(
    'strategy-pack-by-value',
    4,
    'Which set fits in the bag and has the highest total value?',
    'Your bag holds 10 kg. Tent: 6 kg, value 9. Stove: 4 kg, value 7. Camera: 3 kg, value 5. Food: 3 kg, value 6.',
    'Stove, camera and food',
    ['Tent and stove', 'Tent and food', 'Tent, camera and food'],
  ),
  // Half of each earns 50 on a rainy day and 50 on a sunny day: the same average, with no empty days.
  strategy(
    'strategy-umbrellas-sunglasses',
    4,
    'What changes if you stock half of each?',
    'You sell umbrellas and sunglasses. A full stock of umbrellas earns 100 on a rainy day and nothing on a sunny one; sunglasses are the other way round. Rain and sun are equally likely.',
    'The average stays 50 a day, but every day now earns 50',
    ['The average rises to 100 a day', 'The average falls to 25 a day', 'Nothing changes at all'],
  ),
  // X, Y, Z: customers wait 1, 3 and 6 days = 10. Z, Y, X: 3 + 5 + 6 = 14. Y, X, Z: 2 + 3 + 6 = 11.
  strategy(
    'strategy-shortest-first',
    4,
    'Which order makes the total waiting time of the three customers smallest?',
    'You do three jobs, one at a time. Job X takes 1 day, Y takes 2 days and Z takes 3 days. Each customer waits until their own job is finished.',
    'X, Y, Z',
    ['Z, Y, X', 'Y, X, Z', 'The order makes no difference'],
  ),
  // B ends on day 2, C on day 3, A on day 6: all on time. Each other order listed misses a date.
  strategy(
    'strategy-due-dates',
    4,
    'Which order finishes every task on time?',
    'You do one task at a time, starting on day 1. Task A takes 3 days and is due at the end of day 6. Task B takes 2 days and is due at the end of day 2. Task C takes 1 day and is due at the end of day 3.',
    'B, C, A',
    ['C, B, A', 'B, A, C', 'A, B, C'],
  ),
  // Average: big (500 - 300) / 2 = 100, small (200 + 50) / 2 = 125. Worst case: big -300, small +50, none 0.
  strategy(
    'strategy-festival-order',
    4,
    'The festival is as likely to go ahead as not. Which order is best on average, and which has the best worst case?',
    'You must order stock before you know whether a festival will go ahead. A big order earns 500 if it does and loses 300 if it does not. A small order earns 200 if it does and 50 if it does not. No order earns nothing either way.',
    'The small order, on both counts',
    [
      'The big order on average, the small order in the worst case',
      'The big order, on both counts',
      'The big order on average, no order in the worst case',
    ],
  ),

  /* -------- level 5 */
  // Cutting is better whatever the other does (140 > 100 and 70 > 40), so both cut and both get 70.
  strategy(
    'strategy-price-cut',
    5,
    'If each owner thinks only about their own earnings tomorrow, what happens?',
    'Two stalls sell the same juice. If both keep the price, each earns 100 a day. If only one cuts the price, it earns 140 and the other 40. If both cut, each earns 70.',
    'Both cut, and each earns 70 instead of 100',
    [
      'Both keep the price, and each earns 100',
      'Both cut, and each earns 140',
      'Neither can decide, so nothing changes',
    ],
  ),
  // Game A could leave 50, below the 60 needed. Game B leaves at least 70 and gains 5 on average. No game gains 0.
  strategy(
    'strategy-safe-gamble',
    5,
    'Which choice has the best average gain while keeping you sure of getting home?',
    'You have 100 and need at least 60 for the journey home. You may play one game once, or none. Game A: an even chance of winning 200 or losing 50. Game B: an even chance of winning 40 or losing 30.',
    'Game B',
    ['Game A', 'Neither game', 'It makes no difference'],
  ),
  // If A continues, B does better by stopping (3 > 2), which leaves A with 1. So A should stop at once and take 2.
  strategy(
    'strategy-think-ahead-game',
    5,
    'Thinking ahead about what B will do, what should A do?',
    'A and B play a short game, and each wants as many coins as possible. First A may stop the game: A gets 2 coins and B gets none. If A continues, B may stop it: B gets 3 and A gets 1. If B continues too, A gets 4 and B gets 2.',
    'Stop at once and take 2 coins',
    ['Continue, to reach the 4 coins', 'Continue, because B will continue as well', 'It makes no difference to A'],
  ),
  // The first pick is right 1 time in 3. The host's door is always empty, so the other closed door is right 2 times in 3.
  strategy(
    'strategy-three-doors',
    5,
    'Which choice wins more often?',
    'A prize is behind one of three doors. You pick door 1. The host knows where the prize is and always opens an empty door that you did not pick; he opens door 3. You may keep door 1 or switch to door 2.',
    'Switching, which wins 2 times in 3',
    ['Keeping door 1, which wins 2 times in 3', 'Neither: each wins 1 time in 2', 'Switching, which always wins'],
  ),
];

/* ------------------------------------------------------------ root cause analysis */

const rootCause = scenario('rootcause');

export const ROOT_CAUSE = [
  rootCause(
    'rootcause-dry-plant',
    1,
    'What is the most likely cause?',
    'A plant on your desk is wilting. Its soil is dry and hard.',
    'It has not been watered enough',
    ['It has been watered too much', 'Its pot is too large', 'It was moved to the desk last month'],
  ),
  rootCause(
    'rootcause-torch',
    1,
    'What was the cause?',
    'Your torch will not switch on. It worked yesterday. With new batteries it works again.',
    'The old batteries had run out',
    ['The bulb was broken', 'The switch was faulty', 'The torch was too cold'],
  ),
  rootCause(
    'rootcause-wet-floor',
    2,
    'What actually fixes the problem?',
    'The floor near a sink is wet every morning. Someone mops it every day.',
    'Find the leak and repair it',
    ['Mop twice a day', 'Put a mat over the wet patch', 'Use a stronger floor cleaner'],
  ),
  rootCause(
    'rootcause-always-late',
    2,
    'What is the most likely underlying cause?',
    'A student is late for school most days. The reason is different each time: a missed bus, lost shoes, a forgotten bag.',
    'They get ready too late, so any small problem makes them late',
    ['The bus driver leaves early', 'School starts too early for everyone', 'Their shoes are the wrong size'],
  ),
  rootCause(
    'rootcause-ice-cream',
    2,
    'What best explains this?',
    'In one town, ice cream sales and cases of sunburn rise in the same months.',
    'Hot, sunny weather raises both',
    [
      'Eating ice cream causes sunburn',
      'Sunburn makes people buy ice cream',
      'The town counts its sunburn cases wrongly',
    ],
  ),
  rootCause(
    'rootcause-five-whys',
    3,
    'Which fix deals with the root cause?',
    'A delivery van keeps breaking down. The engine overheats because the coolant is low. The coolant is low because a hose leaks. The hose leaks because it was never replaced on time. It was never replaced because nobody keeps a maintenance checklist.',
    'Start a maintenance checklist and follow it',
    [
      'Top up the coolant every morning',
      'Replace the hose and change nothing else',
      'Tell the driver to drive more slowly',
    ],
  ),
  rootCause(
    'rootcause-flat-cake',
    3,
    'What is the best way to find the cause?',
    'Your cake came out flat. You had changed two things from the recipe: a new brand of flour and a lower oven temperature.',
    'Bake again with only one of the two changes undone',
    [
      'Undo both changes and blame the flour',
      'Bake the same way again and hope for a better result',
      'Add more sugar next time',
    ],
  ),
  // Flickers in socket A with either bulb; steady in socket B with either bulb.
  rootCause(
    'rootcause-lamp-socket',
    3,
    'What is causing the flicker?',
    'A lamp flickers. Bulb 1 flickers in socket A and is steady in socket B. Bulb 2 flickers in socket A and is steady in socket B.',
    'Socket A',
    ['Bulb 1', 'Bulb 2', 'Socket B'],
  ),
  rootCause(
    'rootcause-top-ten',
    4,
    'Why does this not show that twelve hours of study causes top results?',
    'A coaching centre advertises: "Our ten top students all studied twelve hours a day."',
    'It says nothing about the students who studied twelve hours and did not reach the top',
    [
      'Twelve hours is too long to measure accurately',
      'Studying has no effect on results',
      'Ten students cannot all study the same number of hours',
    ],
  ),
  rootCause(
    'rootcause-tutors',
    4,
    'What should be checked before deciding that tutors lower scores?',
    'A survey finds that students who have a tutor score lower, on average, than students who do not.',
    'Whether the students who hire tutors were already struggling',
    [
      'Whether tutors teach the wrong syllabus on purpose',
      'Whether the survey asked too many students',
      'Whether tutors charge too much',
    ],
  ),
  rootCause(
    'rootcause-wider-road',
    4,
    'What is the most likely underlying cause?',
    'A city widens a busy road to cut traffic. A year later the jams are as bad as before, and more cars use the road each day than ever.',
    'The faster road drew in extra drivers until it filled up again',
    [
      'The road was built from poor materials',
      'Drivers have become slower',
      'The number of cars in the city has fallen',
    ],
  ),
  // A: 2% of 1,000 = 20 a day. B: 10% of 100 = 10 a day.
  rootCause(
    'rootcause-defects',
    4,
    'Which machine adds more defective parts to the daily total?',
    'Machine A makes 1,000 parts a day, of which 2% are defective. Machine B makes 100 parts a day, of which 10% are defective.',
    'Machine A',
    ['Machine B', 'Both add the same number', 'It cannot be worked out from this'],
  ),
  // Jams only when paper X and a humid day come together.
  rootCause(
    'rootcause-printer',
    5,
    'What causes the jams?',
    'A printer sometimes jams. Records show: paper X on a humid day, jam. Paper X on a dry day, no jam. Paper Y on a humid day, no jam. Paper Y on a dry day, no jam.',
    'Paper X and humidity together; neither alone is enough',
    ['Paper X on its own', 'Humidity on its own', 'Paper Y'],
  ),
  rootCause(
    'rootcause-coach',
    5,
    'What is the more likely explanation?',
    'A coach praises players after their best games and scolds them after their worst. After praise they usually play worse the next time; after a scolding, better. He decides that scolding works and praise does harm.',
    'Very good and very bad games are unusual, so the next one tends to be nearer average whatever he says',
    [
      'Players enjoy being scolded',
      'Praise makes players forget their training',
      'The players swap positions after every game',
    ],
  ),

  /* -------- level 1 */
  rootCause(
    'rootcause-flat-tyre',
    1,
    'What is the most likely cause?',
    'Your bicycle has become hard to pedal, and the back tyre looks squashed where it touches the ground.',
    'The back tyre has lost air',
    ['The seat is too high', 'The bell is broken', 'The chain was oiled yesterday'],
  ),
  rootCause(
    'rootcause-phone-off',
    1,
    'What is the most likely cause?',
    'Your phone will not switch on this morning. Last night it showed 2% battery and you did not plug it in.',
    'The battery has run out',
    ['The screen is cracked', 'The case is too tight', 'The volume is turned down'],
  ),
  rootCause(
    'rootcause-black-toast',
    1,
    'What is the cause?',
    'The toast keeps coming out black. The dial on the toaster is turned to its highest number.',
    'The toaster is set too high',
    ['The bread is too fresh', 'The plate is too cold', 'The kitchen is too bright'],
  ),
  rootCause(
    'rootcause-missed-bus',
    1,
    'Why did you miss the bus?',
    'The bus leaves at 8:00 and left on time. You walked out of your front door at 8:05.',
    'You left home after the bus had gone',
    ['The bus left early', 'The bus was full', 'The bus took a different road'],
  ),
  rootCause(
    'rootcause-wet-notebook',
    1,
    'What is the most likely cause?',
    'Your notebook is soaked. In the same bag, your water bottle is lying on its side with the lid off.',
    'The open bottle spilled in the bag',
    ['The paper is too thin', 'The bag is too large', 'It rained last week'],
  ),
  rootCause(
    'rootcause-cold-room',
    1,
    'Why is the room cold?',
    'A room stays cold although the heater is on and working. A window is wide open.',
    'Warm air is escaping through the open window',
    ['The curtains are too short', 'The door is closed', 'The heater is on the wrong wall'],
  ),

  /* -------- level 2 */
  rootCause(
    'rootcause-ants',
    2,
    'What actually fixes the problem?',
    'Ants come into the kitchen every day and someone wipes them away. An open jar of sugar stands on the counter.',
    'Close the jar and clean up the sugar',
    ['Wipe the ants away twice a day', 'Carry the ants outside one by one', 'Switch the kitchen light off'],
  ),
  rootCause(
    'rootcause-old-yeast',
    2,
    'What is the most likely cause?',
    'Your bread recipe has always worked. Today the dough did not rise. The only thing you did differently was to use yeast from a very old packet.',
    'The old yeast',
    ['The oven, used as always', 'The flour, the same as always', 'The recipe itself'],
  ),
  rootCause(
    'rootcause-lucky-socks',
    2,
    'What is wrong with this conclusion?',
    'A footballer wore red socks for one match and his team won. He now says red socks make the team win.',
    'One win at the same time as the socks does not show that the socks caused it',
    ['Red is an unlucky colour', 'Socks cannot be worn in football', 'The team should have worn blue socks'],
  ),
  rootCause(
    'rootcause-swap-bulb',
    2,
    'What is the quickest way to find out which part is at fault?',
    'A lamp does not light. The fault is either the bulb or the lamp itself. You have a second lamp that works.',
    'Put the bulb into the working lamp',
    ['Buy a new lamp', 'Leave the lamp switched on overnight', 'Clean the lampshade'],
  ),
  rootCause(
    'rootcause-drip-tray',
    2,
    'What actually fixes the problem?',
    "Coffee is found on the office floor by the machine every day. A sign there says 'Be careful'. The machine's drip tray is cracked.",
    'Replace the drip tray',
    ['Put up a bigger sign', 'Mop the floor more often', 'Move the sign closer to the machine'],
  ),
  rootCause(
    'rootcause-car-light',
    2,
    'What is the most likely cause?',
    'A car will not start in the morning. The driver sees that the light inside the car was left on all night.',
    'The light drained the battery',
    ['The tyres are worn', 'The fuel tank is full', 'The radio was too loud'],
  ),
  rootCause(
    'rootcause-faint-print',
    2,
    'What actually fixes the problem?',
    'A printer prints faint pages. Shaking the toner cartridge makes the print darker for about a day.',
    'Replace the toner cartridge',
    ['Shake the cartridge every morning', 'Print every page twice', 'Use thicker paper'],
  ),
  rootCause(
    'rootcause-scale-offset',
    2,
    'What is the most likely cause?',
    'A kitchen scale shows 20 grams too much for everything put on it, and it shows 20 grams when it is empty.',
    'The scale does not start from zero',
    ['Every item has become heavier', 'The kitchen is too warm', 'The items are damp'],
  ),
  rootCause(
    'rootcause-pale-plant',
    2,
    'What is the cause?',
    'Two plants of the same kind get the same soil and the same water. One stands on a sunny windowsill and stays green. The other stands in a dark corner and turns pale.',
    'Too little light',
    ['Too little water', 'The wrong soil', 'The kind of plant'],
  ),

  /* -------- level 3 */
  rootCause(
    'rootcause-first-period',
    3,
    'What is the most likely cause, and what addresses it?',
    "A student's marks have dropped, but only in lessons before 9 am. She has recently started going to bed after midnight.",
    'She is too tired early in the day; an earlier bedtime addresses it',
    [
      'She needs extra homework in every subject',
      'She needs a new school bag',
      'She should change seats in the afternoon',
    ],
  ),
  rootCause(
    'rootcause-website-homework',
    3,
    'What is the most likely underlying cause?',
    'One class always gets its homework in late; the same students hand in homework for every other class on time. That one class posts its tasks on a website that students rarely open.',
    'The students do not see the tasks in time',
    ['The students are lazy', 'The homework is too easy', 'The classroom is too far away'],
  ),
  rootCause(
    'rootcause-lights-out',
    3,
    'What is the most likely cause?',
    "Every light in a house goes out at the same moment. The neighbours' lights are still on.",
    "The house's main switch has tripped",
    [
      'Every bulb burnt out at the same moment',
      'There is a power cut in the whole street',
      'Each light switch broke separately',
    ],
  ),
  rootCause(
    'rootcause-picnic',
    3,
    'What most likely made them ill?',
    'Five people at a picnic fell ill. They ate different things, but all five had the potato salad. Nobody who skipped the potato salad fell ill.',
    'The potato salad',
    ['The bread, which two of them ate', 'Eating outdoors', 'The weather that day'],
  ),
  rootCause(
    'rootcause-second-class',
    3,
    'What does this suggest?',
    'A teacher gives her class a new study app, and their marks improve. Another class, without the app, improves by the same amount over the same weeks.',
    'Something other than the app caused the improvement',
    [
      'The app works twice as well as expected',
      'The app only works for the other class',
      'Marks cannot be compared between classes',
    ],
  ),
  rootCause(
    'rootcause-before-after',
    3,
    'What is wrong with this explanation?',
    "A shop's sales fell in March. The owner blames a rival shop that opened in April.",
    'A cause cannot come after its effect: sales fell before the rival opened',
    ['Rival shops always raise sales', 'The rival has better prices', 'Sales fall whenever a shop opens'],
  ),
  rootCause(
    'rootcause-same-mistake',
    3,
    'What is the most likely underlying cause?',
    'Three new workers, in three different weeks, each make the same mistake on the same form.',
    'The form or the training is unclear',
    ['All three workers are careless', 'The pens are faulty', 'The form is printed on white paper'],
  ),
  rootCause(
    'rootcause-evening-wifi',
    3,
    'What is the most likely cause?',
    'The Wi-Fi at home slows to a crawl at about 7 pm every evening and is fine at other times. At 7 pm the family starts watching videos on three devices at once.',
    'The connection is overloaded at that time',
    ['The cable is broken', 'The password is wrong', 'The router cannot work in the dark'],
  ),
  rootCause(
    'rootcause-absent-student',
    3,
    'Which fix deals with the root cause?',
    'A student fails a quiz because she did not revise. She did not revise because she did not know about the quiz. She did not know because she was absent when it was announced, and nobody told her.',
    'Make sure announcements reach students who were absent',
    ['Give her more time to revise after the quiz', 'Tell her to work harder in general', 'Make the quiz easier'],
  ),
  rootCause(
    'rootcause-june-sales',
    3,
    "Why is the owner's conclusion weak?",
    'A shop selling swimming gear sells far more in June than in winter, every year. In May this year the owner changed the logo, and he says the new logo caused the strong June sales.',
    'Sales rise every June anyway, so the logo may have done nothing',
    ['New logos always double sales', 'The old logo was a better colour', 'June has fewer days than May'],
  ),
  // 19 of the 20 alarms were toast.
  rootCause(
    'rootcause-smoke-alarm',
    3,
    'With nothing else to go on, what is the most likely cause this time?',
    'A smoke alarm in a kitchen goes off about 20 times a year. In 19 of those cases the cause is burnt toast; in 1 it is a real fire. The alarm goes off now.',
    'Burnt toast',
    ['A real fire', 'Both are equally likely', 'Neither: the alarm sounds for no reason'],
  ),
  rootCause(
    'rootcause-drought',
    3,
    'What is the more likely cause of the poor harvest?',
    'A farmer used the same fertiliser two years running. The first year gave a good harvest. The second year gave a poor one, and that summer there was a drought.',
    'The drought',
    ['The fertiliser', 'Planting in spring, as in both years', 'Nothing: both years were the same'],
  ),

  /* -------- level 4 */
  rootCause(
    'rootcause-low-marks-first',
    4,
    'Which finding would most weaken the idea that the game causes low marks?',
    'In a survey, the more hours a week students played a certain game, the lower their marks were.',
    "The heavy players' marks were already low before they started playing",
    ['The game is popular', 'The game is free', 'Some students play only at weekends'],
  ),
  rootCause(
    'rootcause-big-feet',
    4,
    'What best explains this?',
    'In a primary school, children with bigger feet read better than children with smaller feet.',
    'Older children have bigger feet and also read better',
    ['Big shoes help with reading', 'Reading makes feet grow', 'Small feet cause weak eyesight'],
  ),
  rootCause(
    'rootcause-morning-class',
    4,
    'Why does this not show that the class makes people fit?',
    "People who join a gym's morning class are fitter than members who do not. The gym says the class makes people fit.",
    'People who are already fit may be the ones who choose to join',
    ['Morning air is cleaner', 'The class is too short to measure', 'Fitness cannot be changed'],
  ),
  rootCause(
    'rootcause-online-reports',
    4,
    'From what is known, what else could explain the rise?',
    'A town records twice as many bicycle thefts this year as last. This year it also began letting people report a theft online in two minutes.',
    'More thefts are being reported, not necessarily more happening',
    ['Thieves prefer online forms', 'Bicycles have doubled in value', 'Fewer people own bicycles'],
  ),
  rootCause(
    'rootcause-focus-pen',
    4,
    'What is the most likely explanation?',
    "Students are told that a new pen 'helps you focus', and afterwards they say they concentrate better. The pen is an ordinary pen.",
    'Expecting an effect changed what they felt or reported',
    ['The ink improves memory', 'Ordinary pens always improve focus', 'The pen was heavier than usual'],
  ),
  // The regulars still spend 50. The newcomers' purchases of 10 pull the average down.
  rootCause(
    'rootcause-average-sale',
    4,
    'What explains the lower average?',
    "A shop's average sale per customer falls from 50 to 40. Its regular customers still spend 50 each, as before. This month many first-time visitors each bought one small item for 10.",
    'The mix of customers changed; nobody is spending less than before',
    ['Regular customers are spending less', 'Prices were raised', 'The till is adding up wrongly'],
  ),
  rootCause(
    'rootcause-missing-essays',
    4,
    "What is the weakness in the teacher's conclusion?",
    'A teacher reads the essays that were handed in and finds them all good. She concludes that the whole class understood the topic. Ten students did not hand in an essay.',
    'The students who struggled may be the ones who handed nothing in',
    [
      'Good essays prove that everyone understood',
      'Ten students are too few to matter',
      'Essays cannot show understanding',
    ],
  ),
  rootCause(
    'rootcause-more-tests',
    4,
    'What best describes what is going on?',
    'A teacher gives her weakest students extra tests to help them. Their confidence falls, they study less, and their marks drop further, which leads to still more tests.',
    'The fix feeds the problem, so each round makes the next one worse',
    ['The tests are too easy', 'The students need different pens', 'Marks are falling for no reason'],
  ),
  rootCause(
    'rootcause-old-buildings',
    4,
    'What is wrong with this conclusion?',
    'Engineers examine the 200-year-old buildings still standing in a city and find them very solid. They conclude that builders 200 years ago built better than builders today.',
    'The weak old buildings fell down long ago, so only the strong ones are left to examine',
    ['Old bricks get stronger every year', 'New buildings are never examined', 'Buildings cannot be compared'],
  ),
  // Per driver: A has 50 accidents for N drivers, B has 500 for 20 N, which is 25 for N. B is the safer one.
  rootCause(
    'rootcause-per-driver',
    4,
    'What is wrong with the claim?',
    "City A had 50 road accidents last year and city B had 500. A newspaper says B's roads are ten times as dangerous. City B has twenty times as many drivers as city A.",
    'Per driver, B has fewer accidents; the count ignores how many people drive',
    ['Nothing: B is ten times as dangerous', 'The two cities are equally safe per driver', 'Accidents cannot be counted'],
  ),

  /* -------- level 5 */
  // A: 120 of 200 = 60%. B: 820 of 1,100 = 75%. Yet A is ahead on easy cases (90% v 80%) and on hard ones (30% v 20%).
  rootCause(
    'rootcause-two-hospitals',
    5,
    'Why does B do better overall although A does better with each kind of case?',
    'Hospital A cures 90 of its 100 easy cases and 30 of its 100 hard cases. Hospital B cures 800 of its 1,000 easy cases and 20 of its 100 hard cases. Overall, B cures a larger share of its patients than A.',
    'B treats mostly easy cases, which are cured more often at either hospital',
    [
      "B's doctors are better with every kind of case",
      'A has counted its patients wrongly',
      'Hard cases are cured more often at B',
    ],
  ),
  // Of 100 machines: 1 faulty, flagged. 99 good, about 10 of them flagged. So about 1 flagged machine in 11 is faulty.
  rootCause(
    'rootcause-flagged-machine',
    5,
    'Roughly how likely is it that the flagged machine is really faulty?',
    'A fault affects 1 machine in 100. A test flags every faulty machine, but it also wrongly flags 10 of every 100 good machines. A machine has just been flagged.',
    'About 1 in 11',
    ['About 9 in 10', 'About 1 in 2', 'It is certain'],
  ),
  rootCause(
    'rootcause-rush-orders',
    5,
    'What is the most likely root cause of the defects?',
    'In a factory, defects rise whenever overtime rises, so the managers cut overtime. Defects stay just as high. Looking back, defects and overtime had both risen in the weeks when rush orders arrived, and both were low in other weeks.',
    'The rush orders',
    ['The overtime', 'The cut in overtime', 'Chance'],
  ),
  rootCause(
    'rootcause-breakfast-sleep',
    5,
    'What does this suggest?',
    'Students who eat breakfast score higher in tests. The breakfast eaters also sleep longer. When students who sleep the same amount are compared, eating breakfast makes no difference to scores.',
    'Sleep explains the scores; breakfast only goes along with it',
    ['Breakfast raises scores for everyone', 'High scores make students eat breakfast', 'Sleep has no effect on scores'],
  ),
];
