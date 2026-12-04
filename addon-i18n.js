/* English display overlay for add-on decks. Canonical Russian payloads stay untouched. */
(function(){
  'use strict';
  const waiting = [
    ["Expectation Mirror","One player starts making funny movements while the other mirrors them. You can gently stroke the belly or act out surprise, joy and other emotions.","Repeat at least five movements without mistakes."],
    ["Nest Architect","Suggest three ways to organize the space for the baby and make it more convenient for the parents.","Give three specific, realistic suggestions."],
    ["A Lullaby for Two","Sing a lullaby to the little Boss-to-be. Make up your own tune or choose a familiar song.","Sing the song all the way through without stopping."],
    ["A Chat with the Bump","Tell your future baby about your day. Imagine they already understand everything and are listening closely.","Keep talking for at least 30 seconds without using your phone."],
    ["Smile Rehearsal","Show three smiles you might greet your baby with: sleepy, joyful and wonderfully silly.","Show all three. Your partner chooses the most convincing one."],
    ["Quiet Nesting","Take five steps as quietly as possible, as if the baby were already asleep. Finish with an “All under control” gesture.","Complete the task without making a loud noise."],
    ["Eye Contact","Look into each other’s eyes without talking or getting distracted.","Last 30 seconds. Smiling is allowed; looking away is not."],
    ["The Parenting Password","Create a secret word or gesture meaning “I need help”, “Give me five minutes” or “We’ve got this”.","Choose the signal and agree on what it means."],
    ["Parental Instinct","At the same time, name three things you think may be most surprising during the first months of parenthood.","Match on at least one answer. If none match, share your expectations honestly."],
    ["The Maternity-Hospital Handbook","Write three funny rules for “operating” a newborn. For example: never leave unattended; do not attempt a reboot by shaking; check basic needs when crying.","Come up with three rules that make your partner laugh."],
    ["Names and Meanings","Suggest three possible names for the baby and explain the associations or feelings behind each one.","Name three options and explain your choices."],
    ["Silence Radar","Name five sounds or activities that may become rare after the baby arrives: peaceful sleep, quiet mornings, long conversations or spontaneous walks.","Come up with five examples."],
    ["Sell the Hospital Bag","Imagine the hospital bag is the latest must-have survival gadget for parents. Pitch it to your partner as the product of the year.","Give your pitch without bursting into laughter."],
    ["Lullaby Chart-Toppers","Choose any grown-up song and sing its chorus as if it were a genuine lullaby.","Sing the whole chorus while keeping a straight face."],
    ["A Portrait Five Years from Now","Draw your family five years from now. Artistic skills do not matter; add as many details as you can.","Show the drawing and explain what it depicts."],
    ["The Mental Checklist","Name five things or documents to prepare for the trip to the maternity hospital. You may use the hospital’s own checklist as a reference after the challenge.","Name five suitable items."],
    ["Interview with a Future Parent","Your partner asks: “What is the strangest food you think we’ll eat with the baby a year from now?” Give the most unexpected yet convincing answer.","Give an answer that makes your partner laugh or gasp."],
    ["A Wave of Warmth","Remember the most touching moment from this pregnancy and tell your partner about it. You never have to share anything you would rather keep private.","Tell the story to the end; sincerity is not being graded."],
    ["Nursery Check","Review the baby’s future space: what is ready, what is missing and what still needs a safety check.","Find one thing that is ready, one to add and one to check further."],
    ["A Gentle Anchor","One partner places a hand on the other’s shoulder and says three supportive phrases, such as “I’m here”, “We’ll manage” and “You don’t have to do it all alone”.","Say three supportive phrases. Touch only if both are comfortable."],
    ["Plan B","Check the hospital bag or the list of essentials and make sure nothing important is missing.","Review the list and mark anything still needed."],
    ["Night Watch","Tonight, take charge of your partner’s comfort: arrange pillows, bring water and prepare a cozy place to rest.","Take care of three small requests from your partner."],
    ["Comfort Service","Arrange a little foot-care break: a comfortable position, warm water or a gentle foot massage, only if it feels pleasant and appropriate.","Provide ten minutes of comfortable rest. This is not medical treatment; follow a clinician’s advice for swelling or other concerns."],
    ["Early Bird","Prepare breakfast or a favourite snack for your partner.","Prepare and serve it without being reminded."],
    ["Worry-Free Hour","For one hour, leave renovation, shopping, chores and planning aside. Talk about pleasant things, memories and good moments. Never suppress urgent concerns.","Spend one hour enjoying each other’s company."],
    ["A Relaxing Tea Ritual","Arrange a little evening break: a favourite drink, a cozy setting and 15 minutes without devices.","Choose a drink suitable for the recipient and enjoy the time together."],
    ["Expectation Tax","Give your partner one of your game points as a sign of support. If you have no points, record a one-point debt to repay later.","Transfer one point or record the debt."],
    ["Bedtime Story","Choose a book or short story and read it aloud to your partner or the baby-to-be.","Read for at least ten minutes."],
    ["Share the Housework","Take over one household task that usually falls to your partner.","Finish the task completely without handing the work back."],
    ["Nursery Refresh","Tidy the future nursery: put things away, wipe surfaces and air the room. The pregnant partner should not do heavy cleaning or handle harsh chemicals.","Tidy one chosen area."],
    ["Worry Shield","You may cancel one future Care card from this deck.","One-time use. Discard the ability after using it."],
    ["A Quiet-Time Pass","Enjoy one hour of personal space and rest. Your partner takes care of household tasks during that time.","Use once on a mutually agreed day."],
    ["Royal Coffee","Your partner prepares and brings you your favourite drink.","One-time use. The drink must be suitable for the recipient."],
    ["A Craving, Your Call","Choose a favourite dish for a family dinner; your partner arranges or prepares it.","One dinner within a budget agreed in advance."],
    ["Massage Certificate","Enjoy a back, shoulder or hand massage lasting up to 20 minutes.","One-time use, with the recipient’s consent and any pregnancy-related medical advice in mind."],
    ["Screen-Time Sovereign","You choose the film, series or video for your evening together.","One evening with no arguments about what to watch."],
    ["Sleep-In Shield","Sleep one extra hour on a chosen weekend morning.","Your partner handles the morning routine. Use when it suits everyone’s circumstances."],
    ["A Tenderness Coupon","Ask for an extra dose of affection: hugs, kisses, compliments or time together.","One-time use. Every kind of touch requires mutual consent."],
    ["Golden Veto","Cancel one game rule, argument or obligation that arose during the current round.","One-time use. Does not override real agreements, health, safety or caregiving duties."],
    ["Super-Expectation","Luck is on your side! Draw two Reward cards, choose one and return the other to the deck.","Choose one of the two rewards. The other card stays in the deck."]
  ];
  window.MPI18n?.addMessages('en',{'waiting.nav.game':'Game','waiting.nav.tickets':'Passes','waiting.nav.history':'History','waiting.nav.tasks':'Care tasks','waiting.nav.rewards':'Rewards','waiting.nav.abilities':'Abilities','waiting.start':'Start game','waiting.choosePlayer':'Who will take the challenge?','waiting.newGame':'New game','waiting.takeCard':'DRAW A CARD','waiting.challenge':'CHALLENGE','waiting.reward':'REWARD','waiting.care':'CARE','waiting.timerStart':'START TIMER','waiting.timerNote':'You can choose the result after the timer starts.','waiting.successRule':'Success: {rule}'});
  const categories = { 'Лёгкая':'Easy', 'Средняя':'Medium', 'Сложная':'Hard', 'Подготовка':'Preparation', 'Забота':'Care', 'Быт':'Household', 'Игровое':'Game', 'Способность':'Ability', 'Билет':'Pass', 'Особая награда':'Special Reward' };
  function localizeWaiting(card){
    if(!card || window.MPI18n?.getLanguage()!=='en') return card;
    const row=waiting[Number(card.n)-1];
    if(!row) return card;
    return {...card,t:row[0],d:row[1],w:row[2],displayCategory:categories[card.x]||card.x};
  }
  window.MPAddonI18n=Object.freeze({localizeWaiting,waitingCount:waiting.length});
})();