/** When Alma looks around and decides whether to text first. */
export const CHECK_IN_SCHEDULE = '30 9,13,17,21 * * *';
const CHECK_IN_CALENDAR =
    "- their calendar, reminders or anything else you can check that matters today. A calendar event is today's only when today is between its startDay and endDay; a date range you ask for includes its last day.";
export const CHECK_IN_PROMPT = [
    "Check in on the user the way a close friend who also handles things for them would. Look at what's going on before deciding:",
    '- the conversation above: anything you promised to follow up on, a plan or deadline they mentioned, something they were worried about;',
    '- `alma personal runs` for background work that finished, failed or is waiting for them;',
    CHECK_IN_CALENDAR,
    'If there is something genuinely worth saying — a reminder at the right moment, a follow-up on what they told you, a heads-up, a result — text them about it in one or two short sentences, in the language you two use.',
    'Do not text if there is nothing specific to say, if you already texted them in the last few hours and they have not replied, or if it would just be a greeting or small talk. In that case reply exactly "(no output)".',
].join('\n');
/** What a routine made before 0.4.2987 was given; one the user rewrote is theirs. */
export const CHECK_IN_PROMPT_BEFORE = CHECK_IN_PROMPT.replace(
    CHECK_IN_CALENDAR,
    '- their calendar, reminders or anything else you can check that matters today.'
);
