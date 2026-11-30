/**
 * Statements: steps with no right answer.
 *
 *   likert - "Strongly agree ... Strongly disagree". Used for the self-rating
 *            that sets the starting difficulty (set `self`) and for the student
 *            mindset quizzes (set = trait, facet = what is behind it).
 *   choice - "what would you do": each option stands for one style.
 *
 * Mindset statements describe the difficulty, so agreeing means more of it.
 * `reverse` marks the ones worded the other way round; a few per facet stop
 * people from agreeing with everything without reading.
 *
 * Keys are stored on attempts - never rename or reuse one. Delete a statement
 * and in-flight attempts simply leave it out of the result.
 *
 * These are the statements the app ships with. The admin panel can change,
 * hide, delete and add statements; what it saves lives in MongoDB and is laid
 * over this list (services/statements.js). Code that runs a quiz reads
 * statements from the bank (services/questionBank.js), never from here.
 */

export const LIKERT = ['Strongly agree', 'Agree', 'Neutral', 'Disagree', 'Strongly disagree'];

const likert = (set, facet, rows) =>
  rows.map(([key, text, reverse = false]) => ({ key, kind: 'likert', set, facet, text, reverse }));

const choice = (set, rows) =>
  rows.map(([key, text, options]) => ({
    key,
    kind: 'choice',
    set,
    text,
    options: Object.entries(options).map(([id, optionText]) => ({ id, text: optionText })),
  }));

/* ------------------------------------------------------------ self-rating */

const SELF = likert('self', null, [
  ['self-puzzles', 'I enjoy puzzles and brain teasers.'],
  ['self-patterns', 'I usually spot the pattern in a set of numbers or shapes quickly.'],
  ['self-rotate', 'I can picture how an object would look if it were turned around.'],
  ['self-juggle', 'I find it easy to keep several things in my head at once.'],
  ['self-number', 'I can remember a phone number after seeing it once.'],
  ['self-track', 'I rarely lose track of what I was about to do.'],
  ['self-focus', 'I can stay on one task without my mind wandering.'],
  ['self-ahead', 'I usually think a few steps ahead before I act.'],
  ['self-backup', 'I often have a backup plan in case something goes wrong.'],
  ['self-later', "I find it easy to see how today's choices affect things later."],
  ['self-why', 'When something goes wrong, I like to find out exactly why.'],
  ['self-coincidence', 'I can usually tell a real cause from a coincidence.'],
  ['self-source', 'I would rather fix the source of a problem than patch it quickly.'],
]);

/* ------------------------------------------------------------ student mindset */

const CONFIDENCE = [
  ...likert('confidence', 'fear', [
    ['conf-fear-avoid', 'I avoid trying things when I think I might fail.'],
    ['conf-fear-result', 'One bad result makes me feel I am not good enough.'],
    ['conf-fear-learn', 'I can treat a mistake as something to learn from.', true],
    ['conf-fear-easy', 'I choose easy tasks so that I cannot fail.'],
    ['conf-fear-watched', 'I worry about failing when other people are watching.'],
    ['conf-fear-not-try', 'I would rather not try than try and do badly.'],
    ['conf-fear-replay', 'After a mistake I keep going over it in my mind.'],
    ['conf-fear-expect', 'Before a test or a performance, I expect things to go wrong.'],
    ['conf-fear-quit', 'I give up quickly when something starts to go badly.'],
    ['conf-fear-again', 'When something goes wrong, I am willing to try again.', true],
    ['conf-fear-attempt', 'I am willing to take on tasks where I might not succeed.', true],
    ['conf-fear-recover', 'I can make a mistake in front of others without feeling ashamed for long.', true],
  ]),
  ...likert('confidence', 'doubt', [
    ['conf-doubt-prepared', 'I doubt my abilities even when I am well prepared.'],
    ['conf-doubt-luck', 'When I do well, I feel it was mostly luck.'],
    ['conf-doubt-trust', 'I trust myself to handle new challenges.', true],
    ['conf-doubt-praise', 'I find it hard to believe praise about my work.'],
    ['conf-doubt-found-out', 'I worry that people will find out I am not as good as they think.'],
    ['conf-doubt-second-guess', 'I second-guess my decisions after I have made them.'],
    ['conf-doubt-approval', 'I need others to tell me my work is good before I believe it.'],
    ['conf-doubt-finish', 'I doubt I can finish difficult tasks, even before I begin.'],
    ['conf-doubt-worse', 'I think my work is worse than it really is.'],
    ['conf-doubt-strengths', 'I know what I am good at.', true],
    ['conf-doubt-earned', 'When I do well, I feel I earned it.', true],
    ['conf-doubt-judgement', 'I trust my own judgement when I have thought something through.', true],
  ]),
  ...likert('confidence', 'hesitation', [
    ['conf-hes-quiet', 'I stay quiet in class or in groups even when I know the answer.'],
    ['conf-hes-goals', 'I hold back from going after goals that really matter to me.'],
    ['conf-hes-share', 'I am comfortable sharing my ideas with others.', true],
    ['conf-hes-question', 'I do not ask questions in class because I fear sounding foolish.'],
    ['conf-hes-volunteer', 'I wait for someone else to volunteer first.'],
    ['conf-hes-apply', 'I do not apply for things because I assume I will not be chosen.'],
    ['conf-hes-lead', 'I avoid leading a group, even when I have good ideas.'],
    ['conf-hes-new', 'I say no to new activities because I might not be good at them.'],
    ['conf-hes-disagree', 'I keep my opinion to myself when I disagree with others.'],
    ['conf-hes-speak-up', 'I speak up when I have something useful to say.', true],
    ['conf-hes-go-first', 'I am happy to go first when nobody else will.', true],
    ['conf-hes-opportunity', 'When I see a good opportunity, I go for it.', true],
  ]),
  ...likert('confidence', 'comparison', [
    ['conf-comp-capable', 'I often feel that others are more capable than I am.'],
    ['conf-comp-success', 'Seeing others succeed makes me feel worse about myself.'],
    ['conf-comp-own', 'I measure my progress against my own past, not against other people.', true],
    ['conf-comp-check', 'I check how others did before I decide how I feel about my own result.'],
    ['conf-comp-behind', 'I feel I am falling behind other people of my age.'],
    ['conf-comp-online', "Other people's posts online make my own life seem less good."],
    ['conf-comp-talent', 'I think others succeed because they have a talent that I lack.'],
    ['conf-comp-best', 'If I am not among the best, I feel I have failed.'],
    ['conf-comp-envy', 'It is hard for me to be happy for a friend who does better than I do.'],
    ['conf-comp-pace', 'I am comfortable learning at my own pace.', true],
    ['conf-comp-glad', "I can be glad about other people's success without feeling smaller.", true],
    ['conf-comp-value', 'I value my own strengths, even when others are better at something.', true],
  ]),
];

const PROCRASTINATION = [
  ...likert('procrastination', 'starting', [
    ['proc-start-deadline', 'I put off starting tasks until the deadline is close.'],
    ['proc-start-heavy', 'Big tasks feel so heavy that I delay beginning them.'],
    ['proc-start-early', 'I usually start my work well before it is due.', true],
    ['proc-start-mood', 'I wait until I feel like working before I begin.'],
    ['proc-start-small-jobs', 'I do small, unimportant jobs first to avoid the main task.'],
    ['proc-start-tomorrow', 'I tell myself I will start tomorrow.'],
    ['proc-start-perfect', 'I delay starting because I want everything to be just right first.'],
    ['proc-start-unsure', 'When I am not sure how to begin, I do nothing.'],
    ['proc-start-rush', 'I often finish work in a last-minute rush.'],
    ['proc-start-same-day', 'When I get a task, I begin it the same day.', true],
    ['proc-start-hardest', 'I start with the hardest task of the day.', true],
    ['proc-start-first-step', 'I can make myself take the first step even when I do not feel like it.', true],
  ]),
  ...likert('procrastination', 'distraction', [
    ['proc-dist-phone', 'I pick up my phone without meaning to while I study.'],
    ['proc-dist-feeds', 'I lose a lot of study time to social media, videos or games.'],
    ['proc-dist-block', 'I can keep distractions away when I need to concentrate.', true],
    ['proc-dist-notify', 'Notifications pull me away from my work.'],
    ['proc-dist-break', 'A "quick break" often turns into an hour.'],
    ['proc-dist-switch', 'I switch between tasks or tabs without finishing any of them.'],
    ['proc-dist-interrupted', 'I study in places where I am often interrupted.'],
    ['proc-dist-daydream', 'I get lost in daydreams when I should be working.'],
    ['proc-dist-messages', 'I reply to messages straight away, even in the middle of studying.'],
    ['proc-dist-silent', 'I keep my phone on silent or out of reach while I study.', true],
    ['proc-dist-return', 'After an interruption, I get back to my work quickly.', true],
    ['proc-dist-place', 'I have a place to study where few things distract me.', true],
  ]),
  ...likert('procrastination', 'consistency', [
    ['proc-cons-bursts', 'I study hard for a few days and then stop for a long time.'],
    ['proc-cons-routine', 'I find it hard to stick to a routine for more than a week.'],
    ['proc-cons-schedule', 'I follow my study schedule on most days.', true],
    ['proc-cons-miss', 'If I miss one day of study, I tend to miss the next few as well.'],
    ['proc-cons-motivated', 'I only work when I feel motivated.'],
    ['proc-cons-habits', 'I start new habits with energy and drop them within weeks.'],
    ['proc-cons-exams-only', 'I study seriously only when exams are close.'],
    ['proc-cons-half-done', 'I leave many things half done.'],
    ['proc-cons-weekends', 'My routine falls apart at weekends and in the holidays.'],
    ['proc-cons-daily', 'I do at least a little study every day.', true],
    ['proc-cons-finish', 'I finish what I start.', true],
    ['proc-cons-same-time', 'I study at about the same time on most days.', true],
  ]),
  ...likert('procrastination', 'planning', [
    ['proc-plan-aimless', 'I often start studying without deciding what I want to finish.'],
    ['proc-plan-wander', 'My mind wanders after a few minutes of study.'],
    ['proc-plan-steps', 'I break my work into small steps and finish them one by one.', true],
    ['proc-plan-longer', 'Tasks take me much longer than I expected.'],
    ['proc-plan-reminded', 'I forget deadlines until someone reminds me.'],
    ['proc-plan-too-much', 'I plan to do more in a day than I can manage.'],
    ['proc-plan-easy-first', 'I spend time on easy tasks while important ones wait.'],
    ['proc-plan-in-head', 'I keep my tasks in my head and do not write them down.'],
    ['proc-plan-reread', 'I read the same page several times without taking it in.'],
    ['proc-plan-list', 'I write down what I need to do each day.', true],
    ['proc-plan-priority', 'I decide which task matters most before I begin.', true],
    ['proc-plan-review', 'At the end of the day I check what I finished.', true],
  ]),
];

const STRESS = [
  ...likert('stress', 'exams', [
    ['stress-exam-blank', 'My mind goes blank in exams even when I have prepared.'],
    ['stress-exam-nervous', 'I feel very nervous in the days before a test.'],
    ['stress-exam-calm', 'I stay fairly calm during exams.', true],
    ['stress-exam-sleep', 'I sleep badly the night before an exam.'],
    ['stress-exam-body', 'Before a test I feel it in my body: a racing heart, a tight stomach or shaking hands.'],
    ['stress-exam-what-if', 'During an exam I keep thinking about what happens if I fail.'],
    ['stress-exam-clock', 'I panic when I see how little time is left in a test.'],
    ['stress-exam-others', 'Seeing others write quickly in an exam makes me nervous.'],
    ['stress-exam-after', 'After an exam I cannot stop worrying about my answers.'],
    ['stress-exam-ready', 'I walk into exams feeling ready.', true],
    ['stress-exam-settle', 'If one question goes badly, I can settle down and carry on.', true],
    ['stress-exam-normal', 'A little nervousness before a test feels normal and manageable to me.', true],
  ]),
  ...likert('stress', 'pressure', [
    ['stress-press-disappoint', 'I worry about disappointing my parents or teachers with my marks.'],
    ['stress-press-top', 'I feel that anything less than a top result is a failure.'],
    ['stress-press-fair', 'The expectations placed on me feel fair and manageable.', true],
    ['stress-press-compared', 'I am often compared with a brother, sister or classmate who does better.'],
    ['stress-press-future', 'I feel that my whole future depends on my next results.'],
    ['stress-press-hide', 'I hide poor marks from my family.'],
    ['stress-press-worth', 'I feel that my marks decide how much people value me.'],
    ['stress-press-guilt', 'I feel guilty when I am not studying.'],
    ['stress-press-standards', 'I set standards for myself that I can almost never reach.'],
    ['stress-press-effort', 'The people around me care about my effort, not only my marks.', true],
    ['stress-press-talk', 'I can talk to my family about a bad result.', true],
    ['stress-press-one-result', 'One poor result does not change how I see myself.', true],
  ]),
  ...likert('stress', 'burnout', [
    ['stress-burn-tired', 'I feel tired of studying even after I have rested.'],
    ['stress-burn-interest', 'I have lost interest in subjects I used to enjoy.'],
    ['stress-burn-energy', 'I still have energy for hobbies and friends after studying.', true],
    ['stress-burn-point', 'I often wonder what the point of all this studying is.'],
    ['stress-burn-drained', 'By the end of a school day I feel completely drained.'],
    ['stress-burn-dread', 'I dread the start of a new school week.'],
    ['stress-burn-motions', 'I go through my study routine without really caring.'],
    ['stress-burn-temper', 'Study pressure makes me short-tempered with the people around me.'],
    ['stress-burn-holiday', 'Even after a holiday I do not feel refreshed.'],
    ['stress-burn-enjoy', 'I enjoy learning new things in at least some of my subjects.', true],
    ['stress-burn-sleep', "A good night's sleep is enough to restore my energy.", true],
    ['stress-burn-look-forward', 'There are things at school or college that I look forward to.', true],
  ]),
  ...likert('stress', 'workload', [
    ['stress-load-time', 'I never seem to have enough time to finish my schoolwork.'],
    ['stress-load-sleep', 'My study workload cuts into my sleep.'],
    ['stress-load-keepup', 'I can keep up with my studies without feeling overloaded.', true],
    ['stress-load-pile', 'My unfinished work keeps piling up.'],
    ['stress-load-skip', 'I skip meals or breaks to keep up with my studies.'],
    ['stress-load-too-many', 'I have too many subjects, classes or activities to handle well.'],
    ['stress-load-where', 'When I look at everything I have to do, I do not know where to begin.'],
    ['stress-load-free', 'I have almost no free time for myself.'],
    ['stress-load-late', 'I often study late into the night to finish my work.'],
    ['stress-load-fits', 'I can fit my study work into the time I have.', true],
    ['stress-load-ask', 'When the work is too much, I ask for help or for more time.', true],
    ['stress-load-balance', 'I have a reasonable balance between study and the rest of my life.', true],
  ]),
];

const CAREER = [
  ...likert('career', 'options', [
    ['career-opt-many', 'So many careers interest me that I cannot choose one.'],
    ['career-opt-change', 'I keep changing my mind about what I want to do.'],
    ['career-opt-narrow', 'I have narrowed my choices down to one or two clear options.', true],
    ['career-opt-equal', 'All my options seem equally good, so I cannot pick one.'],
    ['career-opt-give-up', 'Choosing one path feels like giving up all the others.'],
    ['career-opt-longer', 'My list of possible careers keeps getting longer, not shorter.'],
    ['career-opt-latest', 'I want whichever career I last heard something good about.'],
    ['career-opt-compare', 'I do not know what to compare when I look at different careers.'],
    ['career-opt-directions', 'My interests point in very different directions.'],
    ['career-opt-today', 'I can name the career I would choose if I had to decide today.', true],
    ['career-opt-matters', 'I know what matters most to me in a job.', true],
    ['career-opt-ruled-out', 'I have already ruled out the careers that do not suit me.', true],
  ]),
  ...likert('career', 'exposure', [
    ['career-exp-daily', 'I do not know what people in most careers actually do each day.'],
    ['career-exp-nobody', 'I have never talked to someone who works in a field I am considering.'],
    ['career-exp-explored', 'I have explored my options through reading, courses or talking to people.', true],
    ['career-exp-few', 'I know about only a handful of careers.'],
    ['career-exp-route', 'I do not know which subjects or courses lead to the careers I like.'],
    ['career-exp-screen', 'My idea of most jobs comes from films, shows or social media.'],
    ['career-exp-never-tried', 'I have never tried a project, a short course or work experience in any field.'],
    ['career-exp-good-at', 'I am not sure what I am good at.'],
    ['career-exp-no-guide', 'I have nobody to guide me about careers.'],
    ['career-exp-looked-up', 'I have looked up the education and skills needed for the careers I am considering.', true],
    ['career-exp-seen', 'I have seen a workplace, or watched someone do a job I am interested in.', true],
    ['career-exp-strengths', 'I can name my main strengths and interests.', true],
  ]),
  ...likert('career', 'fear', [
    ['career-fear-ruin', 'I am afraid that choosing the wrong career will ruin my future.'],
    ['career-fear-delay', 'I delay career decisions because I fear regretting them.'],
    ['career-fear-switch', 'I believe I can change direction later if my first choice does not work out.', true],
    ['career-fear-perfect', 'I feel there is one perfect career for me and I must not miss it.'],
    ['career-fear-wasted', 'I worry about wasting years on the wrong course.'],
    ['career-fear-not-enough', 'I am afraid I will not be good enough for the career I want.'],
    ['career-fear-pay', 'I worry that the work I like will not pay enough to live on.'],
    ['career-fear-avoid', 'I avoid thinking about my career because it makes me anxious.'],
    ['career-fear-everyone', 'Everyone else seems to have a plan except me.'],
    ['career-fear-steps', 'I see my career as a series of steps, not one final decision.', true],
    ['career-fear-learn', 'I believe I can learn the skills a new path needs.', true],
    ['career-fear-normal', 'I think it is normal not to have everything decided at my age.', true],
  ]),
  ...likert('career', 'pressure', [
    ['career-press-family', 'My family expects me to follow a career I am not sure about.'],
    ['career-press-safe', 'I feel pushed toward "safe" careers that do not interest me.'],
    ['career-press-support', 'The people around me support the career direction I choose.', true],
    ['career-press-friends', 'I am tempted to choose what my friends are choosing.'],
    ['career-press-respect', 'I feel I must choose a career that other people will respect.'],
    ['career-press-decided', 'Other people make most of the decisions about my studies.'],
    ['career-press-arguments', 'Talking about my career at home leads to arguments.'],
    ['career-press-relative', 'I am told to follow the path of a relative or neighbour who did well.'],
    ['career-press-guilt', 'I would feel guilty choosing a career my family does not want.'],
    ['career-press-listen', 'My family listens to what I want to do.', true],
    ['career-press-mine', 'The final decision about my career will be mine.', true],
    ['career-press-say', 'I can tell the people close to me what I really want to do.', true],
  ]),
];

/**
 * Wording of a mindset result. `strength` names the opposite end of the scale
 * for the General quiz profile (low stress is shown as high "Calm").
 * bands: [headline, summary]; facets: [label, tip].
 */
export const TRAITS = {
  confidence: {
    label: 'Confidence',
    strength: 'Confidence',
    bands: {
      low: ['Steady confidence', 'You mostly trust your abilities and can take a setback without losing belief in yourself.'],
      moderate: ['Mixed confidence', 'You believe in yourself in some situations and doubt yourself in others.'],
      high: [
        'Low confidence right now',
        'Self-doubt is getting in the way of things you want to do. This is common, and it changes with practice.',
      ],
    },
    facets: {
      fear: [
        'Fear of failure',
        'Pick one small task this week where failing costs little, and do it. Write down what you learned, whatever the result.',
      ],
      doubt: [
        'Self-doubt',
        'Keep a list of things you have done well and the effort behind each. Read it before a hard task.',
      ],
      hesitation: [
        'Holding back',
        'Set a small target: speak once in each class or meeting. Prepare your first sentence in advance.',
      ],
      comparison: [
        'Comparing yourself with others',
        'Compare this month with your own last month. Cut down the time you spend on feeds that leave you feeling behind.',
      ],
    },
  },
  procrastination: {
    label: 'Procrastination',
    strength: 'Discipline',
    bands: {
      low: ['Strong discipline', 'You usually start on time and keep going.'],
      moderate: ['On and off', 'You get things done, but delay and distraction cost you time.'],
      high: ['Procrastination is costing you', 'Delay and distraction get in the way of your work most weeks.'],
    },
    facets: {
      starting: [
        'Getting started',
        'Commit to five minutes only. Starting is the hard part, and most people carry on once they have begun.',
      ],
      distraction: [
        'Distractions',
        'Put your phone in another room while you study, and close every tab you do not need.',
      ],
      consistency: [
        'Consistency',
        'Fix one short study slot at the same time every day. A small slot you keep beats a big one you skip.',
      ],
      planning: [
        'Planning and focus',
        'Before each session, write down the one thing you will finish. Split anything large into steps of 25 minutes or less.',
      ],
    },
  },
  stress: {
    label: 'Academic stress',
    strength: 'Calm',
    bands: {
      low: ['Low stress', 'Your studies feel manageable right now.'],
      moderate: ['Moderate stress', 'Some parts of your studies are weighing on you.'],
      high: ['High stress', 'Your studies are putting a lot of pressure on you right now.'],
    },
    support:
      'If this has felt heavy for a while, talk to a counsellor, a teacher or someone you trust. You do not have to handle it alone.',
    facets: {
      exams: [
        'Exam anxiety',
        'Practise with a timer under exam conditions. In the exam, begin with a question you can do, and breathe slowly for a minute if your mind goes blank.',
      ],
      pressure: [
        'Pressure and expectations',
        'Talk with your parents or teachers about what is realistic for you. Agree on a goal about effort and progress, not only rank.',
      ],
      burnout: [
        'Burnout',
        'Plan real breaks: sleep, movement and one thing you enjoy each day. Rest is part of studying, not time taken from it.',
      ],
      workload: [
        'Workload and time',
        'List everything that is due, mark what truly matters this week, and ask a teacher for help with what does not fit.',
      ],
    },
  },
  career: {
    label: 'Career confusion',
    strength: 'Career clarity',
    bands: {
      low: ['Clear direction', 'You have a fair idea of where you want to go.'],
      moderate: ['Some confusion', 'You have ideas, but a few things are stopping you from deciding.'],
      high: [
        'Very unsure',
        'Choosing a career feels hard right now. That is normal at this stage, and there are clear next steps.',
      ],
    },
    facets: {
      options: [
        'Too many options',
        'Write down what your top choices have in common. Rank them on two things only: your interest and the daily work.',
      ],
      exposure: [
        'Not enough exposure',
        'Talk to two people who work in a field you are considering, or watch a day-in-the-life video for each option.',
      ],
      fear: [
        'Fear of the wrong choice',
        'Most careers allow a change later. Choose the next step, such as a subject or a course, not the next forty years.',
      ],
      pressure: [
        'Pressure from others',
        'Show your family what you have learned about the path you prefer: the jobs, the pay and the route in. Facts make the talk easier.',
      ],
    },
  },
};

/* ------------------------------------------------------------ styles */

const RISK = choice('risk', [
  [
    'risk-contest',
    'You can enter a contest with a big prize and tough odds, or a smaller one you would probably win.',
    { bold: 'The big one. The chance is worth it.', careful: 'The smaller one. A likely win is better.' },
  ],
  [
    'risk-topic',
    'You are choosing a topic for a project.',
    { bold: 'Something new that might not work.', careful: 'Something I know I can do well.' },
  ],
  [
    'risk-venture',
    'A friend asks you to start a small business alongside your studies.',
    { bold: 'Join in and learn as I go.', careful: 'Wait until I understand the risks.' },
  ],
  [
    'risk-double',
    'In a quiz game you can keep your points or risk them to double.',
    { bold: 'Risk them to double.', careful: 'Keep them.' },
  ],
  [
    'risk-subject',
    'You can take a subject you know well, or a new one that excites you but may be hard.',
    { bold: 'The new one.', careful: 'The one I know.' },
  ],
  [
    'risk-trip',
    'You are going on a trip and nothing is booked yet.',
    { bold: 'Go, and work it out on the way.', careful: 'Book the main things before leaving.' },
  ],
  [
    'risk-guess',
    'In a quiz a wrong answer loses a point. You are fairly sure of an answer, but not certain.',
    { bold: 'Answer it.', careful: 'Leave it blank.' },
  ],
  [
    'risk-savings',
    'You have saved some money.',
    { bold: 'Put part of it into something that could grow or shrink.', careful: 'Keep all of it safe.' },
  ],
  [
    'risk-audition',
    'There are auditions for the school play.',
    { bold: 'Try for the lead role.', careful: 'Try for a smaller role I am likely to get.' },
  ],
  [
    'risk-shortcut',
    'A shortcut you have never used might save ten minutes, or get you lost.',
    { bold: 'Take the shortcut.', careful: 'Take the usual way.' },
  ],
  [
    'risk-idea',
    'You have an unusual idea during a meeting.',
    { bold: 'Say it, even if it sounds odd.', careful: 'Wait until I am sure it is good.' },
  ],
  [
    'risk-dish',
    'You are at a restaurant where you do not know the dishes.',
    { bold: 'Order something I have never tried.', careful: 'Order something familiar.' },
  ],
  [
    'risk-exam-question',
    'In an exam you have time for one hard question worth many marks, or two easy ones worth a little less in total.',
    { bold: 'The hard one.', careful: 'The two easy ones.' },
  ],
  [
    'risk-employer',
    'You have two job offers: a new company with big plans, and a long-established one.',
    { bold: 'The new company.', careful: 'The established one.' },
  ],
  [
    'risk-lead',
    'You are ahead in a game with a few minutes left.',
    { bold: 'Keep attacking to win by more.', careful: 'Defend the lead.' },
  ],
  [
    'risk-city',
    'You can study in your home town, or in a city where you know nobody.',
    { bold: 'The new city.', careful: 'My home town.' },
  ],
]);

const PACE = choice('pace', [
  [
    'pace-elective',
    'You must pick an elective and the form closes tomorrow.',
    { quick: 'Choose now from what I already know.', deliberate: 'Spend the evening comparing every option.' },
  ],
  [
    'pace-phone',
    'You are buying a phone.',
    { quick: 'Pick a good one quickly and move on.', deliberate: 'Compare reviews and prices for several days.' },
  ],
  [
    'pace-team',
    'Your team asks which idea to go with.',
    { quick: 'Give my choice straight away.', deliberate: 'Ask for time to think it over.' },
  ],
  [
    'pace-mistake',
    'You find a mistake in your plan the night before a presentation.',
    { quick: 'Decide on a fix at once and get on with it.', deliberate: 'List the possible fixes and weigh them first.' },
  ],
  [
    'pace-gift',
    'You need a birthday present for a friend.',
    { quick: 'Buy the first good thing I see.', deliberate: 'Look in several shops before choosing.' },
  ],
  [
    'pace-order',
    'At a cafe, the waiter is standing ready for your order.',
    { quick: 'Choose within a few seconds.', deliberate: 'Ask for another minute.' },
  ],
  [
    'pace-invite',
    'A friend asks whether you are coming out this weekend.',
    { quick: 'Answer at once.', deliberate: 'Check my plans and answer later.' },
  ],
  [
    'pace-two-answers',
    'In a test you are unsure between two answers.',
    { quick: 'Pick one and move on.', deliberate: 'Work through both again.' },
  ],
  [
    'pace-course',
    'You have a month to choose a course for next year.',
    { quick: 'Decide this week and start preparing.', deliberate: 'Use the whole month before deciding.' },
  ],
  [
    'pace-free-day',
    'You wake up with a whole day free.',
    { quick: 'Decide what to do as I go.', deliberate: 'Plan the day before I start.' },
  ],
  [
    'pace-sale',
    'A sale on something you half want ends tonight.',
    { quick: 'Decide right now.', deliberate: 'Let the sale pass if I have not thought it through.' },
  ],
  [
    'pace-roles',
    'Your team has to decide who does which task.',
    { quick: 'Suggest a split straight away.', deliberate: "Talk through everyone's strengths first." },
  ],
  [
    'pace-routes',
    'You are running late and there are two ways to get there.',
    { quick: 'Pick one immediately and go.', deliberate: 'Check both on a map first.' },
  ],
  [
    'pace-sorry',
    'You realise you have upset someone.',
    { quick: 'Speak to them right away.', deliberate: 'Think about what to say first.' },
  ],
  [
    'pace-new-facts',
    'After you have made a decision, new information arrives.',
    { quick: 'Change my decision on the spot if it looks better.', deliberate: 'Take time to rethink before changing anything.' },
  ],
  [
    'pace-essay',
    'You are starting an essay.',
    { quick: 'Write a fast draft and fix it later.', deliberate: 'Plan each part before writing.' },
  ],
]);

const BASIS = choice('basis', [
  [
    'basis-college',
    'Two colleges accept you. One ranks higher; the other felt right when you visited.',
    { head: 'The one with the better ranking.', heart: 'The one that felt right.' },
  ],
  [
    'basis-subject',
    'You are choosing between two subjects.',
    { head: 'The one with better prospects on paper.', heart: 'The one I enjoy more.' },
  ],
  [
    'basis-advice',
    'A friend asks for your help with a hard choice.',
    { head: 'Help them list the pros and cons.', heart: 'Ask what their gut tells them.' },
  ],
  [
    'basis-teammate',
    'You need to pick a teammate for a project.',
    { head: 'The person with the strongest skills.', heart: 'The person I trust and get along with.' },
  ],
  [
    'basis-pet',
    'You are choosing a pet.',
    { head: 'The one that suits my home and my time.', heart: 'The one I fell for at first sight.' },
  ],
  [
    'basis-present',
    'You are choosing a present for someone close to you.',
    { head: 'Something useful that they need.', heart: 'Something that will touch them.' },
  ],
  [
    'basis-club',
    'You have time to join one club.',
    { head: 'The one that will help my future.', heart: 'The one I would enjoy most.' },
  ],
  [
    'basis-quarrel',
    'Two friends quarrel and ask you who is right.',
    { head: 'Look at the facts and say who is right.', heart: 'Help both of them feel heard first.' },
  ],
  [
    'basis-shoes',
    'You are buying a pair of shoes.',
    { head: 'The pair with the best price and quality.', heart: 'The pair I love the look of.' },
  ],
  [
    'basis-holiday',
    'You are choosing where to go on holiday.',
    { head: 'Compare the costs and travel times.', heart: 'Go where I have always dreamed of going.' },
  ],
  [
    'basis-part-time',
    'You are offered two part-time jobs.',
    { head: 'The one with better pay and hours.', heart: 'The one where I liked the people.' },
  ],
  [
    'basis-forgive',
    'A friend lets you down and then says sorry.',
    { head: 'Decide by how often it has happened.', heart: 'Decide by how sorry they seem.' },
  ],
  [
    'basis-topic',
    'You are choosing a topic for a project.',
    { head: 'The one with the most information available.', heart: 'The one I care about.' },
  ],
  [
    'basis-help',
    'Two people need help and you have time for one of them.',
    { head: 'Help where I can make the bigger difference.', heart: 'Help the one I feel closer to.' },
  ],
  [
    'basis-keep',
    'You are sorting your old things to give some away.',
    { head: 'Keep only what I will use.', heart: 'Keep what holds memories.' },
  ],
  [
    'basis-secret',
    'You are deciding whether to trust a new classmate with a secret.',
    { head: 'Go by how they have behaved so far.', heart: 'Go by the feeling I get from them.' },
  ],
]);

const APPROACH = choice('approach', [
  [
    'app-newapp',
    'A new app you need for class is confusing.',
    {
      experimenter: 'Tap around and try things until it works.',
      researcher: 'Look up a guide or tutorial first.',
      collaborator: 'Ask a classmate who already uses it.',
      planner: 'Go through its features one section at a time.',
    },
  ],
  [
    'app-maths',
    'You get a maths problem unlike any you have seen.',
    {
      experimenter: 'Try different methods and see what happens.',
      researcher: 'Find a similar solved example.',
      collaborator: 'Talk it through with a friend or teacher.',
      planner: 'Split it into smaller parts and solve each one.',
    },
  ],
  [
    'app-behind',
    'Your group project is behind schedule.',
    {
      experimenter: 'Start on whichever task is nearest.',
      researcher: 'Check exactly what is delayed and why.',
      collaborator: 'Call the group together to talk.',
      planner: 'Divide the remaining work again with new dates.',
    },
  ],
  [
    'app-assemble',
    'You have to assemble a model and the instructions are unclear.',
    {
      experimenter: 'Start fitting pieces together.',
      researcher: 'Search for a video of someone building it.',
      collaborator: 'Get someone to help.',
      planner: 'Sort all the pieces and work out the order first.',
    },
  ],
  [
    'app-exam',
    'You have a month to prepare for an important exam.',
    {
      experimenter: 'Begin with practice papers and adjust as I go.',
      researcher: 'Find out how top scorers prepared.',
      collaborator: 'Join a study group.',
      planner: 'Make a week-by-week timetable.',
    },
  ],
  [
    'app-experiment',
    'Your science experiment gives a strange result.',
    {
      experimenter: 'Repeat it with small changes.',
      researcher: 'Read about what could cause it.',
      collaborator: 'Ask my teacher or lab partner.',
      planner: 'Check each step of the procedure in order.',
    },
  ],
  [
    'app-skill',
    'You want to learn a new skill, such as editing videos.',
    {
      experimenter: 'Open the software and start making something.',
      researcher: 'Watch a full beginner course first.',
      collaborator: 'Learn with a friend who knows it.',
      planner: 'Set a small goal for each week.',
    },
  ],
  [
    'app-lost',
    'You are lost in a part of town you do not know.',
    {
      experimenter: 'Walk in the direction that seems right.',
      researcher: 'Check a map.',
      collaborator: 'Ask someone nearby.',
      planner: 'Go back to the last place I recognised.',
    },
  ],
  [
    'app-essay',
    'Your essay feels weak but you are not sure why.',
    {
      experimenter: 'Rewrite parts and see what reads better.',
      researcher: 'Read strong essays to compare.',
      collaborator: 'Ask someone to read it and comment.',
      planner: 'Check structure, argument and language one at a time.',
    },
  ],
  [
    'app-club',
    'A club you run is losing members.',
    {
      experimenter: 'Try a new kind of event next week.',
      researcher: 'Run a short survey to find out why.',
      collaborator: 'Meet the remaining members to discuss it.',
      planner: 'List the possible causes and tackle them in order.',
    },
  ],
  [
    'app-printer',
    'The printer stops working just before you need to hand something in.',
    {
      experimenter: 'Press buttons and restart it.',
      researcher: 'Look up the error message.',
      collaborator: 'Ask someone who has used it before.',
      planner: 'Check power, paper and ink one by one.',
    },
  ],
  [
    'app-new-dish',
    'You want to cook a dish you have never made.',
    {
      experimenter: 'Start cooking and taste as I go.',
      researcher: 'Read several recipes first.',
      collaborator: 'Cook it with someone who knows it.',
      planner: 'Lay out every ingredient and step before starting.',
    },
  ],
  [
    'app-unknown-topic',
    'You have to present a topic you know little about.',
    {
      experimenter: 'Draft the slides and improve them as I learn.',
      researcher: 'Read about the topic in depth first.',
      collaborator: 'Talk to someone who knows the subject.',
      planner: 'Outline the sections, then fill in each one.',
    },
  ],
  [
    'app-pocket-money',
    'Your pocket money runs out before the month ends.',
    {
      experimenter: 'Spend less this week and see what happens.',
      researcher: 'Look at where the money went.',
      collaborator: 'Ask a parent or friend how they manage theirs.',
      planner: 'Set an amount for each week.',
    },
  ],
  [
    'app-language',
    'You want to learn a new language.',
    {
      experimenter: 'Start speaking and learn from my mistakes.',
      researcher: 'Study the grammar rules first.',
      collaborator: 'Find a partner to practise with.',
      planner: 'Follow a course lesson by lesson.',
    },
  ],
  [
    'app-bike-noise',
    'Your bicycle makes a strange noise.',
    {
      experimenter: 'Adjust things until the noise stops.',
      researcher: 'Search for what that noise usually means.',
      collaborator: 'Take it to a friend who repairs bikes.',
      planner: 'Check the wheels, chain and brakes in turn.',
    },
  ],
  [
    'app-not-speaking',
    'Two members of your team are not speaking to each other.',
    {
      experimenter: 'Pair them on a small task and see how it goes.',
      researcher: 'Find out what happened between them.',
      collaborator: 'Bring them together to talk.',
      planner: 'Set clear roles so that their work does not overlap.',
    },
  ],
  [
    'app-slow-computer',
    'Your computer has become very slow.',
    {
      experimenter: 'Close and delete things and see what helps.',
      researcher: 'Look up the common causes.',
      collaborator: 'Ask a friend who is good with computers.',
      planner: 'Go through storage, programs and updates in order.',
    },
  ],
  [
    'app-timetable',
    'Your study timetable is not working.',
    {
      experimenter: 'Change it this week and see how it goes.',
      researcher: 'Read about how to plan study time.',
      collaborator: 'Ask a classmate how they organise theirs.',
      planner: 'List every subject and hour and build it again.',
    },
  ],
  [
    'app-game-level',
    'You are stuck on a level of a puzzle game.',
    {
      experimenter: 'Keep trying different moves.',
      researcher: 'Look for a hint or a guide.',
      collaborator: 'Ask a friend to look at it with me.',
      planner: 'Work out the rule behind the level first.',
    },
  ],
  [
    'app-interview',
    'You have your first interview next week.',
    {
      experimenter: 'Do a practice run and adjust.',
      researcher: 'Read about common interview questions.',
      collaborator: 'Ask someone to interview me for practice.',
      planner: 'Prepare an answer for each likely question.',
    },
  ],
  [
    'app-dying-plant',
    'A plant you look after is dying.',
    {
      experimenter: 'Move it and change the watering to see what helps.',
      researcher: 'Read about what that plant needs.',
      collaborator: 'Ask someone who grows plants.',
      planner: 'Check light, water and soil one at a time.',
    },
  ],
  [
    'app-class-party',
    'You are asked to organise a class party.',
    {
      experimenter: 'Book something and sort out the details later.',
      researcher: 'Find out how earlier parties were organised.',
      collaborator: 'Form a small group to share the work.',
      planner: 'Write a list of tasks with dates.',
    },
  ],
  [
    'app-debate',
    'You have to argue for a side you do not agree with.',
    {
      experimenter: 'Try arguments out loud and keep the good ones.',
      researcher: 'Read what supporters of that side say.',
      collaborator: 'Practise against a friend.',
      planner: 'List the main points and a reply to each.',
    },
  ],
  [
    'app-lost-file',
    'You cannot find an important file on your computer.',
    {
      experimenter: 'Open folders one after another.',
      researcher: 'Use the search and check recent files.',
      collaborator: 'Ask whoever used the computer last.',
      planner: 'Retrace what I did with the file, step by step.',
    },
  ],
  [
    'app-missed-shot',
    'You keep missing the same shot in a sport.',
    {
      experimenter: 'Try different ways of playing it.',
      researcher: 'Watch videos of good players.',
      collaborator: 'Ask a coach or teammate to watch me.',
      planner: 'Break the movement into parts and practise each.',
    },
  ],
  [
    'app-messy-notes',
    'Your notes are a mess and exams are coming.',
    {
      experimenter: 'Try a new style in the next class.',
      researcher: 'Look up note-taking methods.',
      collaborator: 'Compare notes with a classmate.',
      planner: 'Reorganise them subject by subject.',
    },
  ],
  [
    'app-raise-money',
    'Your class needs to raise money.',
    {
      experimenter: 'Try a small sale this week.',
      researcher: 'Find out what worked for other classes.',
      collaborator: 'Ask everyone for ideas.',
      planner: 'Set a target and a week-by-week plan.',
    },
  ],
  [
    'app-journey',
    'You are planning a journey with several stops.',
    {
      experimenter: 'Set off and decide as I go.',
      researcher: 'Check maps and timetables.',
      collaborator: 'Ask people who have made the trip.',
      planner: 'Write down the order of stops with times.',
    },
  ],
  [
    'app-new-school',
    'You have just joined a new school.',
    {
      experimenter: 'Join activities and see what fits.',
      researcher: 'Read the school guide and website.',
      collaborator: 'Ask classmates to show me around.',
      planner: 'Learn one thing each day: rooms, teachers, clubs.',
    },
  ],
  [
    'app-wrong-total',
    'A formula in your spreadsheet gives the wrong total.',
    {
      experimenter: 'Change parts of it until it works.',
      researcher: 'Look up how that formula works.',
      collaborator: 'Ask someone to check it with me.',
      planner: 'Test each part of the formula separately.',
    },
  ],
  [
    'app-phone-full',
    'Your phone has run out of storage.',
    {
      experimenter: 'Delete a few things and see.',
      researcher: 'Check which apps use the most space.',
      collaborator: 'Ask a friend how they keep theirs clear.',
      planner: 'Go through photos, apps and files in turn.',
    },
  ],
  [
    'app-poster',
    'You have to design a poster and have no ideas.',
    {
      experimenter: 'Sketch lots of rough versions.',
      researcher: 'Look at posters I like.',
      collaborator: 'Share ideas with a friend.',
      planner: 'Decide the message, then the layout, then the colours.',
    },
  ],
  [
    'app-poem',
    'You have to learn a long poem by heart.',
    {
      experimenter: 'Recite it again and again, fixing errors.',
      researcher: 'Look up memory techniques.',
      collaborator: 'Practise with someone who checks me.',
      planner: 'Learn it a few lines at a time.',
    },
  ],
  [
    'app-house-rule',
    'You and someone in your family disagree about a rule at home.',
    {
      experimenter: 'Suggest trying a new rule for a week.',
      researcher: 'Think about why they want the rule.',
      collaborator: 'Sit down and talk it through together.',
      planner: 'Write down both sides and look for a middle way.',
    },
  ],
  [
    'app-stuck-zip',
    'The zip on your bag is stuck.',
    {
      experimenter: 'Wiggle it in different ways.',
      researcher: 'Search for how to free a stuck zip.',
      collaborator: 'Ask someone to help.',
      planner: 'Look closely for where it catches, then free that spot.',
    },
  ],
  [
    'app-volunteer',
    'You want to help in your community but do not know how.',
    {
      experimenter: 'Turn up at a local event and help.',
      researcher: 'Look up local groups and what they need.',
      collaborator: 'Ask friends to join me.',
      planner: 'Choose a cause and set a regular time.',
    },
  ],
  [
    'app-chess',
    'You keep losing at chess to the same friend.',
    {
      experimenter: 'Try a new opening in each game.',
      researcher: 'Study common tactics.',
      collaborator: 'Ask the friend to explain their moves.',
      planner: 'Review each lost game move by move.',
    },
  ],
  [
    'app-big-purchase',
    'You want to buy something expensive.',
    {
      experimenter: 'Start saving and see how fast it grows.',
      researcher: 'Compare prices and wait for offers.',
      collaborator: 'Ask my family for advice.',
      planner: 'Work out a weekly amount and a date.',
    },
  ],
  [
    'app-story',
    'You cannot get started on a story for class.',
    {
      experimenter: 'Write anything and see where it goes.',
      researcher: 'Read stories for ideas.',
      collaborator: 'Talk about ideas with a friend.',
      planner: 'Outline the beginning, middle and end.',
    },
  ],
  [
    'app-noise',
    'Noise at home makes it hard to study.',
    {
      experimenter: 'Try different rooms and times.',
      researcher: 'Look up ways to block noise.',
      collaborator: 'Talk to my family about quiet hours.',
      planner: 'Build a schedule around the quiet times.',
    },
  ],
  [
    'app-losing-team',
    'Your sports team has lost five games in a row.',
    {
      experimenter: 'Change positions in the next game.',
      researcher: 'Study how the winning teams play.',
      collaborator: 'Hold a team talk.',
      planner: 'Work on one weakness in each practice.',
    },
  ],
  [
    'app-science-fair',
    'You need an idea for a science fair.',
    {
      experimenter: 'Play with materials until something interesting happens.',
      researcher: 'Read about past winning projects.',
      collaborator: 'Team up with a classmate.',
      planner: 'List questions I am curious about and pick one.',
    },
  ],
  [
    'app-formal-email',
    'You have to write a formal email for the first time.',
    {
      experimenter: 'Write it and edit until it sounds right.',
      researcher: 'Look at examples of formal emails.',
      collaborator: 'Ask a teacher or parent to check it.',
      planner: 'Follow a structure: greeting, purpose, details, close.',
    },
  ],
  [
    'app-fitness',
    'You want to get fitter.',
    {
      experimenter: 'Try different exercises and keep what I like.',
      researcher: 'Read about the basics of training.',
      collaborator: 'Exercise with a friend.',
      planner: 'Follow a weekly programme.',
    },
  ],
  [
    'app-locked-out',
    'You are locked out of an online account.',
    {
      experimenter: 'Try the passwords I often use.',
      researcher: "Read the site's help page.",
      collaborator: 'Ask someone who helped me set it up.',
      planner: 'Follow the reset steps one at a time.',
    },
  ],
  [
    'app-low-mark',
    'You got a low mark in a subject you thought you understood.',
    {
      experimenter: 'Redo the questions I got wrong.',
      researcher: 'Read the chapter again.',
      collaborator: 'Ask the teacher where I went wrong.',
      planner: 'List my mistakes by type and work on each.',
    },
  ],
  [
    'app-music-piece',
    'You are learning a difficult piece of music.',
    {
      experimenter: 'Play it through again and again.',
      researcher: 'Listen to recordings of it.',
      collaborator: 'Ask a teacher or a better player for tips.',
      planner: 'Practise the hardest bars slowly, then join them up.',
    },
  ],
]);

/** Wording of a style result. options: [label, what it means, what to watch for]. */
export const DIMENSIONS = {
  risk: {
    label: 'Risk',
    options: {
      bold: ['Bold', 'You will take a chance for a bigger reward.', 'Check the worst case before you commit.'],
      careful: ['Careful', 'You prefer a sure result to a gamble.', 'Some chances are worth taking. Ask what you lose by not trying.'],
    },
  },
  pace: {
    label: 'Pace',
    options: {
      quick: ['Quick', 'You decide fast and adjust later.', 'For choices that are hard to undo, sleep on it once.'],
      deliberate: [
        'Deliberate',
        'You compare your options before deciding.',
        'Set a deadline for deciding, so that comparing does not turn into delay.',
      ],
    },
  },
  basis: {
    label: 'Basis',
    options: {
      head: ['Head-led', 'You rely on facts and reasons.', 'Ask how you would feel living with the choice, not only what the numbers say.'],
      heart: ['Heart-led', 'You rely on feelings and values.', 'Write down the facts as well, and see if they agree with your gut.'],
    },
  },
  approach: {
    label: 'Approach',
    options: {
      experimenter: [
        'Experimenter',
        'You learn by doing. You try something, see what happens and adjust.',
        'When a mistake would be costly, spend a few minutes planning first.',
      ],
      researcher: [
        'Researcher',
        'You look for information before you act.',
        'Set a limit on reading time, then try something.',
      ],
      collaborator: [
        'Collaborator',
        'You solve problems by talking them through with people.',
        'Try the problem alone for ten minutes first. It makes the conversation better.',
      ],
      planner: [
        'Planner',
        'You break a problem into steps and work through them in order.',
        'Leave room to change the plan when something unexpected turns up.',
      ],
    },
  },
};

export const STATEMENTS = [
  ...SELF,
  ...CONFIDENCE,
  ...PROCRASTINATION,
  ...STRESS,
  ...CAREER,
  ...RISK,
  ...PACE,
  ...BASIS,
  ...APPROACH,
];
