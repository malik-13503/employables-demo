"""Demo seed content.

The Interview Roulette questions below are SAMPLE questions written for this demo so the
game can be played end to end. In the real platform the client's own question bank is
imported through the admin dashboard (CSV upload) using exactly the same columns.
"""
import random

GAMES = [
    # number 0 = starter game, as in the prototype's library
    dict(id="employability-foundations", number=0, title="Employability Foundations", label="Starter",
         subtitle="Skills, attitudes and the basics of work",
         description="A warm-up game covering transferable skills, attitudes and the basics employers look for."),
    dict(id="cv-showdown", number=1, title="CV Showdown", label="CVs & applications", subtitle="", description="Build a CV that gets noticed."),
    dict(id="interview-roulette", number=2, title="Interview Roulette", label="Interview preparation",
         subtitle="Real UK interview scenarios",
         description="Spin through real UK interview scenarios – first impressions, STAR answers, tricky questions and your rights.",
         demo=True),
    dict(id="job-hunt-hustle", number=3, title="Job Hunt Hustle", label="Job searching", subtitle="", description="Find and judge job adverts."),
    dict(id="first-day-frenzy", number=4, title="First Day Frenzy", label="Starting work", subtitle="", description="Survive your first day at work."),
    dict(id="workplace-chaos", number=5, title="Workplace Chaos", label="Workplace behaviour", subtitle="", description="Handle everyday workplace situations."),
    dict(id="payslip-panic", number=6, title="Payslip Panic", label="Pay & money", subtitle="", description="Understand your payslip, tax and deductions."),
    dict(id="communication-clash", number=7, title="Communication Clash", label="Communication", subtitle="", description="Communicate clearly with colleagues and customers."),
    dict(id="career-crossroads", number=8, title="Career Crossroads", label="Career planning", subtitle="", description="Plan your next steps into work."),
    dict(id="know-your-rights", number=9, title="Know Your Rights", label="Employment rights", subtitle="", description="Your rights and responsibilities at work."),
    dict(id="problem-solver", number=10, title="Problem Solver", label="Problem solving", subtitle="", description="Work through problems as a team."),
]

# topic label, difficulty, question, options (as written), index of correct option, explanation, fixed option order?
_Q = [
    # ---------------- Foundation ----------------
    ("Preparation", "foundation", "Your interview is tomorrow. What is the most useful thing to do tonight?",
     ["Re-read the job advert and research the organisation", "Learn a script off by heart, word for word",
      "Stay up late practising so you don't forget anything", "Nothing – it's better to be spontaneous"], 0,
     "Interviewers expect you to know what the role involves and what the organisation does. Matching your examples to the job advert is the quickest win – then get a good night's sleep."),
    ("First impressions", "foundation", "What time should you aim to arrive for a face-to-face interview?",
     ["10–15 minutes early", "Exactly on the minute", "About an hour early", "A few minutes late is fine if you're busy"], 0,
     "Arriving 10–15 minutes early gives you time to find the room, sign in and settle your nerves. Much earlier can put pressure on reception; late creates a poor first impression."),
    ("First impressions", "foundation", "You're not sure of the dress code for an interview. What should you wear?",
     ["Something slightly smarter than staff would normally wear there", "Whatever is most comfortable",
      "Your gym kit, so you look energetic", "Your most fashionable going-out outfit"], 0,
     "If in doubt, aim one step smarter than the everyday dress at that workplace. You can also ask the person who invited you to interview."),
    ("Answering with STAR", "foundation", "In the STAR technique for answering interview questions, what does the 'A' stand for?",
     ["Action", "Attitude", "Ability", "Answer"], 0,
     "STAR stands for Situation, Task, Action, Result. The Action – what YOU did – is where most of your answer should focus."),
    ("Tricky questions", "foundation", "The interviewer says: 'Tell me about yourself.' What is the best kind of answer?",
     ["A short summary of your skills and experience that fit this job", "Your full life story, starting with school",
      "'It's all on my CV'", "Your hobbies and what you did at the weekend"], 0,
     "Keep it to around a minute: who you are, the experience and skills that match the role, and why you're interested. It sets the tone for the rest of the interview."),
    ("After the interview", "foundation", "At the end, the interviewer asks: 'Do you have any questions for us?' What should you do?",
     ["Ask one or two questions about the role, the team or training", "Say 'No, I think you've covered everything'",
      "Ask how soon you can book a holiday", "Ask how much the interviewer earns"], 0,
     "Having questions ready shows real interest. Ask about the day-to-day work, the team, training or what success looks like in the role."),
    ("Phone & video interviews", "foundation", "You have a video interview from home. Which is the best preparation?",
     ["Test your camera, microphone and internet beforehand", "Join from a busy café so you look sociable",
      "Keep your phone on loud in case it's urgent", "Join at the exact start time without checking anything"], 0,
     "Test the link and your equipment in advance, find a quiet, well-lit space with a plain background, and log in a few minutes early."),
    ("First impressions", "foundation", "Which body language usually gives the best impression in an interview?",
     ["Sitting up, making natural eye contact and smiling", "Arms folded and leaning back",
      "Looking at the floor to seem humble", "Checking your phone between questions"], 0,
     "Open body language, natural eye contact and a friendly smile help you come across as confident and engaged – even if you feel nervous."),
    ("Tricky questions", "foundation", "You're asked why you left your last job. You didn't get on with your manager. What's the best approach?",
     ["Stay positive and focus on what you're looking for next", "Explain in detail everything your manager did wrong",
      "Refuse to answer the question", "Say you've never had a job before"], 0,
     "Criticising a past employer can make interviewers worry you'd do the same to them. Be honest but brief, then talk about what you want from your next role."),
    ("Preparation", "foundation", "Your bus has broken down and you're going to be late for your interview. What should you do?",
     ["Call the employer before the interview time to explain", "Turn up late and say nothing",
      "Don't go – they won't want to see you now", "Wait until the interview time has passed, then email"], 0,
     "Contact them as soon as you know – ideally by phone, before the start time. Most employers will wait or rearrange if you're honest and polite."),
    ("Your rights", "foundation", "Can you ask an employer for adjustments at interview – for example extra time or an accessible room?",
     ["Yes – employers should make reasonable adjustments for disabled candidates", "No – you have to manage on your own",
      "Only if you already work for them", "Only for jobs in the public sector"], 0,
     "Under the Equality Act 2010, employers must make reasonable adjustments so disabled candidates aren't put at a disadvantage during recruitment, including at interview."),
    ("After the interview", "foundation", "You've just finished an interview you enjoyed. What is a good next step?",
     ["Send a short thank-you email within a day or so", "Phone them every day until they decide",
      "Post about the interviewer on social media", "Stop applying for any other jobs"], 0,
     "A brief thank-you email keeps you in their mind and shows good manners. Keep applying elsewhere until you've accepted an offer in writing."),

    # ---------------- Intermediate ----------------
    ("Answering with STAR", "intermediate", "Using STAR, which part of your answer should usually take the most time?",
     ["Situation", "Task", "Action", "Result"], 2,
     "Set the scene briefly, then spend most of your answer on the specific actions you took. Finish with the result – ideally something measurable.", True),
    ("Answering with STAR", "intermediate", "You're describing a team project. Which phrasing works best in a competency answer?",
     ["'I suggested a new rota, then I organised…'", "'We decided to…'", "'They told us to…'", "'Someone in the team…'"], 0,
     "Interviewers are assessing you, not the team. Use 'I' to make your own contribution clear, while still showing you worked well with others."),
    ("Tricky questions", "intermediate", "'What is your biggest weakness?' Which answer is strongest?",
     ["A real but manageable weakness, plus what you're doing to improve it", "'I don't have any weaknesses'",
      "'I'm a perfectionist' – with no example", "A weakness that is essential to the job"], 0,
     "Be genuine and show self-awareness. Pick something that won't stop you doing the job and explain the steps you're taking – for example a course or a new habit."),
    ("Tricky questions", "intermediate", "You have a two-year gap on your CV because you were caring for a relative. How should you handle it?",
     ["Explain it briefly and honestly, and mention the skills you used", "Hope they don't ask about it",
      "Make up a job to fill the gap", "Apologise repeatedly for the gap"], 0,
     "Gaps are common. Be honest and brief, and highlight transferable skills such as organisation, patience and problem-solving. Never invent jobs – it can lead to a withdrawn offer."),
    ("Pay, offers & checks", "intermediate", "The interviewer asks about your salary expectations. What's the best approach?",
     ["Research the typical pay for the role and give a realistic range", "Say you'll take anything",
      "Name the highest figure you can think of", "Refuse to discuss pay"], 0,
     "Look at similar job adverts so you know the going rate. A sensible range shows you know your worth and leaves room for discussion."),
    ("Phone & video interviews", "intermediate", "During a video interview, where should you look when you're speaking?",
     ["At the camera, as much as you can", "At your own image on screen", "Out of the window while you think", "At your notes the whole time"], 0,
     "Looking at the camera feels like eye contact to the interviewer. Put the camera at eye level and keep any notes brief and close to it."),
    ("Preparation", "intermediate", "'Why do you want to work here?' What makes a strong answer?",
     ["Specific reasons linked to what the organisation does and the role", "'I need a job and you were hiring'",
      "'It's close to my house'", "'My friend works here and says it's easy'"], 0,
     "Show you've done your research: mention their services, values or recent news, and link them to your skills and goals."),
    ("First impressions", "intermediate", "You're in a panel interview with three interviewers. Who should you look at when answering?",
     ["Mainly the person who asked, but include the others too", "Only the person who asked the question",
      "Only the most senior person", "Nobody – look at the table"], 0,
     "Start and finish your answer with the person who asked, but glance at the other panel members so everyone feels included."),
    ("Your rights", "intermediate", "An interviewer asks: 'Are you planning to have children soon?' Which statement is correct?",
     ["You don't have to answer – questions like this can lead to discrimination claims", "You must answer, or they can end the interview",
      "It's a fair question for any job", "It's only unlawful to ask men this"], 0,
     "Sex, and pregnancy and maternity, are protected characteristics under the Equality Act 2010. You can politely steer the conversation back to your skills for the role."),
    ("Pay, offers & checks", "intermediate", "You receive a 'conditional offer'. What does this usually mean?",
     ["The offer depends on things like references and pre-employment checks", "The job is yours whatever happens",
      "You must start the next day", "You'll only be paid once you pass probation"], 0,
     "A conditional offer is subject to checks such as references, right to work and sometimes a DBS or health check. Don't resign from a current job until the conditions are met."),
    ("Tricky questions", "intermediate", "'What would you do if a customer shouted at you?' What is the interviewer mainly looking for?",
     ["That you'd stay calm, listen and follow procedure or get help if needed", "That you'd shout back to stand up for yourself",
      "That you'd walk away and leave them", "That you'd immediately give them a refund"], 0,
     "Situational questions test judgement. Describe staying calm, listening, apologising for their experience, solving what you can and involving a manager if needed."),
    ("After the interview", "intermediate", "You weren't offered the job. What's the most useful thing to do?",
     ["Ask politely for feedback so you can improve", "Send an angry email",
      "Give up applying for similar roles", "Leave a bad review of the company online"], 0,
     "Feedback helps you improve next time, and staying polite keeps the door open – employers sometimes come back when another vacancy opens."),

    # ---------------- Advanced ----------------
    ("Your rights", "advanced", "Before making a job offer, when can an employer usually ask about your health or disability?",
     ["Only in limited cases, such as arranging adjustments for the interview", "Whenever they like, for any reason",
      "Never, under any circumstances", "Only if you are over 50"], 0,
     "Section 60 of the Equality Act 2010 restricts health questions before an offer. Exceptions include arranging adjustments for the recruitment process or checking you can do a task that is essential to the job."),
    ("Pay, offers & checks", "advanced", "An employer asks to see your passport or a share code before you start. Why?",
     ["They must check every new employee's right to work in the UK", "To check your credit score",
      "To decide your salary", "Only because of where you were born"], 0,
     "Employers must check all new staff's right to work before employment starts and should treat every candidate the same way. People with an eVisa or settled status can give a share code for an online check."),
    ("Your rights", "advanced", "You have a criminal conviction that is now 'spent'. For most jobs, do you have to tell an employer about it?",
     ["No – for most jobs you don't have to disclose a spent conviction", "Yes, always",
      "Only if they ask you twice", "Only if they ask in writing"], 0,
     "Under the Rehabilitation of Offenders Act 1974, spent convictions don't usually need to be disclosed. Some roles – for example those needing a standard or enhanced DBS check – have different rules."),
    ("Answering with STAR", "advanced", "Which ending gives a STAR answer the strongest 'Result'?",
     ["'…complaints fell by a third in two months, and I was asked to train new starters.'", "'…and that was it, really.'",
      "'…and the team was happy.'", "'…and I don't know what happened after I left.'"], 0,
     "Strong results are specific and, where possible, measurable. Add what you learned or what happened next to show impact."),
    ("Tricky questions", "advanced", "'Where do you see yourself in five years?' You're not sure. What's the best answer?",
     ["Talk about skills you want to develop and how this role helps you grow", "'Doing your job!'",
      "'Probably working somewhere else'", "'I have no idea'"], 0,
     "Employers want to know you're motivated and likely to stay. Focus on development – learning, responsibility, qualifications – that fits the organisation."),
    ("Pay, offers & checks", "advanced", "Your contract has a one-month notice period. A new employer wants you to start in one week. What's the professional response?",
     ["Explain your notice period and ask if they can agree a later start date", "Leave your current job without telling them",
      "Call in sick for the rest of the month", "Turn down the job straight away"], 0,
     "Be honest about your contractual notice – most employers will wait. You can also ask your current employer whether they'd agree to release you earlier."),
    ("Your rights", "advanced", "An interviewer asks: 'What year did you leave school?' Why could this be a problem?",
     ["It could be used to work out your age, which is a protected characteristic", "It isn't a problem at all",
      "Schools don't keep records", "Only universities can be asked about"], 0,
     "Age is a protected characteristic under the Equality Act 2010. Unless it's relevant to the role, questions that reveal your age can lead to discrimination claims."),
    ("Preparation", "advanced", "In an assessment centre group exercise, what are assessors usually looking for?",
     ["Someone who contributes ideas, listens and helps the group reach a decision", "The person who talks the most",
      "Someone who stays quiet to avoid mistakes", "Someone who completes the task alone"], 0,
     "Group exercises test teamwork, communication and influence. Bring others in, build on their ideas and keep an eye on the time and the goal."),
    ("Pay, offers & checks", "advanced", "You're offered a job paying less than you hoped. What is a reasonable next step?",
     ["Politely ask if there's flexibility, explaining the value you bring", "Accept immediately and complain later",
      "Ignore the offer for two weeks", "Accept it, then don't turn up"], 0,
     "It's normal to negotiate respectfully. Use your research on typical pay and your relevant experience, and get the final offer in writing before you resign elsewhere."),
    ("Phone & video interviews", "advanced", "You're asked to record answers for a one-way video interview with no live interviewer. What's the best approach?",
     ["Treat it like a real interview – prepare, dress smartly and speak to the camera", "Read from a script word for word",
      "Record it on the bus to save time", "Use as little time as possible for each answer"], 0,
     "Recorded interviews are often scored against set criteria. Practise on your phone, use STAR, keep to the time given and check your lighting and sound."),
    ("Tricky questions", "advanced", "'Tell me about a time you failed.' What's the best way to answer?",
     ["Choose a real example, take responsibility and explain what you learned", "Say you've never failed",
      "Blame someone else for what happened", "Describe a serious mistake in your current job in full detail"], 0,
     "This tests honesty and resilience. Own the mistake, keep the story brief, and spend most of the answer on how you put it right and what you learned."),
    ("After the interview", "advanced", "Two employers have offered you a job. What is the most professional way to handle it?",
     ["Ask for a short time to decide, accept one and politely decline the other", "Accept both and decide later",
      "Ignore the one you don't want", "Keep asking each employer to beat the other's offer"], 0,
     "It's fine to ask for a day or two to decide. Once you choose, decline the other offer promptly and politely – you may want to work with them in future."),
]

_PREFIX = {"foundation": "F", "intermediate": "I", "advanced": "A"}


def interview_roulette_questions():
    """Return the sample questions with the correct answer spread evenly across A–D."""
    rng = random.Random(2026)
    out, counters = [], {"foundation": 0, "intermediate": 0, "advanced": 0}
    for n, row in enumerate(_Q):
        topic, diff, text, opts, ci, expl = row[:6]
        fixed = len(row) > 6 and row[6]
        counters[diff] += 1
        opts = list(opts)
        if not fixed:
            correct = opts.pop(ci)
            rng.shuffle(opts)
            target = (n * 3 + 1) % 4  # deterministic, evenly spread
            opts.insert(target, correct)
            ci = target
        out.append(dict(
            id=f"IR-{_PREFIX[diff]}{counters[diff]:02d}", game_id="interview-roulette", topic=topic, difficulty=diff,
            question=text, options=opts, correct_index=ci, explanation=expl,
        ))
    return out


if __name__ == "__main__":
    qs = interview_roulette_questions()
    from collections import Counter
    print(len(qs), Counter(q["correct_index"] for q in qs), Counter(q["difficulty"] for q in qs), Counter(q["topic"] for q in qs))
