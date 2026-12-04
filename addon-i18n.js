(() => {
  'use strict';

  // Display-only English copy. The original Russian deck remains canonical
  // for game rules, saved progress, card IDs and Supabase content.
  const waiting = [
    null,
    { title: "Bump Mirror", description: "One player makes silly movements while the other mirrors them. You can gently cradle the bump or act out surprise, joy and other emotions.", success: "Mirror at least five movements without missing one." },
    { title: "Nest Designer", description: "Come up with three ideas for making the baby's space practical, cosy and easier for the parents to use.", success: "Share three specific, realistic ideas." },
    { title: "Lullaby for Two", description: "Sing a lullaby to the future Boss. Make up a tune or choose a familiar song.", success: "Sing the whole song without stopping." },
    { title: "A Little Chat with the Bump", description: "Tell your baby-to-be how your day went. Imagine they're already listening to every word.", success: "Keep talking for at least 30 seconds without using your phone." },
    { title: "Smile Rehearsal", description: "Try three smiles you'll greet your baby with: sleepy, over-the-moon happy and gloriously ridiculous.", success: "Show all three. Your partner picks the most convincing one." },
    { title: "Ninja Nesting", description: "Take five super-quiet steps as if the baby were already asleep. Finish with a confident “all under control” gesture.", success: "Complete the mission without making a loud noise." },
    { title: "Eye Contact", description: "Look into each other's eyes without talking or getting distracted.", success: "Make it to 30 seconds. Smiling is allowed; looking away isn't." },
    { title: "Our Secret Parent Code", description: "Invent a secret word or gesture for “I need help”, “I need five minutes” or “We've got this”.", success: "Create the code and agree on what it means." },
    { title: "Parenting Intuition", description: "At the same time, name three things you think might surprise you most in the first few months of parenthood.", success: "Match on at least one answer. No matches? An honest chat about your expectations still counts as a win." },
    { title: "The Newborn User Manual", description: "Write three tongue-in-cheek instructions for operating a newborn.~For example:~• Never leave unattended.~• Do not attempt a reboot by shaking.~• If crying, check the basic needs first.", success: "Come up with three lines that make your partner laugh." },
    { title: "Names with Meaning", description: "Suggest three possible baby names and explain the feelings or associations behind each one.", success: "Name three options and explain your choices." },
    { title: "Silence Forecast", description: "Name five sounds or activities that might become rare once the baby arrives.~For example: a full night's sleep, a quiet morning, long chats or spontaneous outings.", success: "Come up with five answers." },
    { title: "The Maternity Bag Pitch", description: "Pretend the hospital bag is the hottest new survival gadget for parents. Sell it to your partner as the must-have product of the year.", success: "Deliver the pitch without cracking up." },
    { title: "Lullaby Chart-Topper", description: "Pick any grown-up song and sing its chorus as if it were a genuine lullaby.", success: "Finish the chorus with a perfectly straight face." },
    { title: "Family Portrait: Five Years On", description: "Draw your family five years from now. Artistic talent doesn't matter; the more little details, the better.", success: "Show your picture and explain what's happening in it." },
    { title: "The Mental Checklist", description: "Name five things or documents to get ready for the trip to the maternity hospital.", success: "Name five useful items. You can check your hospital's own list after the challenge." },
    { title: "Interview with a Future Parent", description: "Your partner asks: “What's the strangest dish you think we'll be eating with the baby a year from now?”~Make your answer as unexpected and convincing as possible.", success: "Give an answer that surprises or makes your partner laugh." },
    { title: "The Aww Moment", description: "Remember the most heart-melting moment of the pregnancy so far and tell your partner about it.", success: "Tell the story through to the end. No one has to share anything they're not comfortable discussing." },
    { title: "Nest Safety Check", description: "Take a quick look around the baby's future space: what's ready, what's missing and what still needs a safety check?", success: "Find three things: what's ready, what needs adding and what needs a closer safety check." },
    { title: "A Gentle Anchor", description: "One partner places a hand on the other's shoulder and shares three supportive words for the future parent.~For example:~“I'm right here.”~“We'll figure it out.”~“You don't have to do it all alone.”", success: "Share all three phrases. Touch is always optional and must be welcome." },
    { title: "Plan B, Baby", description: "Check your hospital bag or essentials list together. Make sure nothing important has been missed.", success: "Review the list and note anything still missing.", category: "Preparation" },
    { title: "Night Watch", description: "Tonight, one player takes charge of their partner's comfort: fluff the pillows, bring some water or set up a cosy place to rest.", success: "Take care of three little requests.", category: "Care" },
    { title: "Comfort Concierge", description: "Set up a little foot-care break for your partner: a comfy position, warm water or a gentle foot rub—only if it feels good and suits how they're feeling.", success: "Create ten minutes of comfortable downtime. This isn't medical treatment; follow a clinician's advice about swelling or other symptoms.", category: "Care" },
    { title: "Early Bird Special", description: "Make your partner breakfast or their favourite snack.", success: "Prepare and serve it without being asked.", category: "Home life" },
    { title: "Worry-Free Hour", description: "For one hour, put renovations, shopping, chores and logistics on pause. Stick to happy topics, favourite memories and good things.", success: "Enjoy an hour of pleasant conversation. Important concerns should never be ignored or bottled up.", category: "Game" },
    { title: "A Little Tea-Time Reset", description: "Plan a cosy mini break: a favourite drink, a comfy setting and 15 minutes away from screens.", success: "Choose a drink that suits the recipient and enjoy the time together.", category: "Care" },
    { title: "The Waiting-Game Tax", description: "Give your partner one game point as a little show of support.~No points to give? You take a one-point IOU and pay it back when you can.", success: "Hand over a point or write down the IOU.", category: "Game" },
    { title: "A Bedtime Story", description: "Pick a book or a short story and read it aloud to your partner or your baby-to-be.", success: "Read for at least ten minutes.", category: "Care" },
    { title: "Take a Chore Off Their Plate", description: "Take over one household task that usually falls to your partner.", success: "Finish the whole task without handing it straight back.", category: "Home life" },
    { title: "Nursery Reset", description: "Tidy the baby's future space: put things away, wipe surfaces and air out the room.", success: "Get one chosen area in order. The pregnant partner should avoid heavy cleaning and harsh chemicals.", category: "Preparation" },
    { title: "Worry Shield", description: "You earn the right to cancel one future Care card from this deck.", success: "One-time use. The card is discarded after the ability is used.", category: "Ability" },
    { title: "Peace-and-Quiet Pass", description: "Enjoy one hour of personal time and rest while your partner takes care of the household tasks.", success: "Use the pass on a day that works for both of you.", category: "Pass" },
    { title: "The Royal Coffee Run", description: "Your partner makes and brings you your favourite drink.", success: "One-time use. The drink must be suitable for the recipient's health needs.", category: "Pass" },
    { title: "Your Dinner, Your Call", description: "Choose a favourite dish for family dinner. Your partner takes care of cooking it or ordering it in.", success: "One dinner within a budget you've agreed on in advance.", category: "Pass" },
    { title: "Massage Voucher", description: "The recipient gets a back, shoulder or hand massage lasting up to 20 minutes.", success: "One-time use, with the recipient's consent and any pregnancy-related medical guidance in mind.", category: "Pass" },
    { title: "Remote Control Royalty", description: "Tonight, you get to pick the film, series or video you watch together.", success: "One evening with no debate over what to watch.", category: "Pass" },
    { title: "Sleep-In Pass", description: "The recipient gets to sleep in for an extra hour on a weekend morning of their choice.", success: "Your partner handles the morning tasks. Use the pass only if it works for everyone's wellbeing and circumstances.", category: "Pass" },
    { title: "A Little Extra Affection", description: "Ask for an extra dose of tenderness: a hug, a kiss, a compliment or some quality time together.", success: "One-time use. Any physical affection must be mutually welcome.", category: "Pass" },
    { title: "The Waiting-Game Golden Veto", description: "Cancel one game rule, debate or game-related obligation from the current round.", success: "One-time use. Real-life agreements, health, safety and care responsibilities are never cancelled.", category: "Ability" },
    { title: "Super-Waiting Bonus", description: "Today, luck is on your side!~Draw two Reward cards, choose your favourite and put the other one back.", success: "Keep one of the two rewards. Use the chosen card straight away.", category: "Special reward" }
  ];

  const categoryMap = {
    "Лёгкая": "Easy", "Средняя": "Medium", "Сложная": "Hard",
    "Подготовка": "Preparation", "Забота": "Care", "Быт": "Home life",
    "Игровое": "Game", "Способность": "Ability", "Билет": "Pass",
    "Особая награда": "Special reward"
  };

  function localize(deck, number, card) {
    if (!card || !window.MPI18n || window.MPI18n.getLanguage() !== 'en') return card;
    if (deck !== 'waiting') return card;
    const copy = waiting[Number(number)];
    if (!copy) return card;
    if (Array.isArray(card)) return [copy.title, copy.description, copy.success, card[3]];
    return {
      ...card,
      t: copy.title,
      d: copy.description,
      w: copy.success,
      x: copy.category || categoryMap[card.x] || card.x
    };
  }

  window.MPAddonI18n = Object.freeze({ localize, waitingCount: waiting.length - 1 });
})();
