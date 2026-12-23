// A bank shares an answer type. Every prompt can be the shared question or the outlier question.
export const OUTLIER_QUESTION_BANKS = [
  {
    name: 'Savory toppings and fillings',
    prompts: [
      'What topping would you order on a pizza?',
      'What ingredient makes an omelet better?',
      'What would you put on a baked potato?',
      'What filling belongs in a grilled cheese?',
      'What would you add to a bowl of mac and cheese?',
      'What topping would you put on a tray of nachos?',
    ],
  },
  {
    name: 'Sweet spreads and toppings',
    prompts: [
      'What would you spread on a piece of toast?',
      'What topping would you add to a stack of pancakes?',
      'What would you swirl into vanilla yogurt?',
      'What would you dollop on a bowl of oatmeal?',
      'What would you spoon over vanilla ice cream?',
      'What spread or dip would you eat with sliced apples?',
    ],
  },
  {
    name: 'Fruit',
    prompts: [
      'What fruit is worth eating even when it gets messy?',
      'What fruit would you want in a breakfast smoothie?',
      'What fruit do you wish stayed in season longer?',
      'What fruit would you put in a picnic fruit salad?',
      'What fruit would you serve on a cheese board?',
      'What fruit is the most disappointing when it is underripe?',
    ],
  },
  {
    name: 'Vegetables',
    prompts: [
      'What vegetable tastes better roasted?',
      'What vegetable would you try growing in a backyard?',
      'What vegetable adds the best crunch to a salad?',
      'What vegetable would you put in a soup you could eat all week?',
      'What vegetable did you appreciate more as you got older?',
      'What vegetable would you choose as a side for a fancy meal?',
    ],
  },
  {
    name: 'Desserts',
    prompts: [
      'What dessert would you request on your birthday?',
      'What dessert would you buy at a bake sale?',
      'What dessert is worth waiting for at a restaurant?',
      'What dessert would you bring to a potluck?',
      'What dessert tastes especially good the next day?',
      'What dessert looks easiest to make until you try it?',
    ],
  },
  {
    name: 'Nonalcoholic drinks',
    prompts: [
      'What nonalcoholic drink would you want after a hot afternoon outside?',
      'What nonalcoholic drink would you serve with brunch?',
      'What nonalcoholic drink do you like better homemade?',
      'What nonalcoholic drink would you order with dessert?',
      'What nonalcoholic drink would you want in a reusable bottle all day?',
      'What nonalcoholic drink is worth paying extra for at a café?',
    ],
  },
  {
    name: 'Snack foods',
    prompts: [
      'What snack would you pack for a road trip?',
      'What snack would you sneak into a movie theater?',
      'What snack would you put out for a game night?',
      'What snack would you want halfway through a hike?',
      'What snack is hardest to stop eating once you open the bag?',
      'What snack would you serve alongside a cheese board?',
    ],
  },
  {
    name: 'Breakfast foods',
    prompts: [
      'What breakfast food would you order at a diner?',
      'What breakfast food would you make for overnight guests?',
      'What breakfast food is worth waking up early for?',
      'What breakfast food would you eat for dinner?',
      'What breakfast food would you bring to a brunch potluck?',
      'What breakfast food would you grab before a long drive?',
    ],
  },
  {
    name: 'Movies',
    prompts: [
      'What movie would you show someone from another planet?',
      'What movie would you put on at a sleepover?',
      'What movie would you like to see on a huge screen?',
      'What movie would you enjoy watching with the sound off?',
      'What movie could you quote from memory?',
      'What movie would you pick for a rainy afternoon?',
    ],
  },
  {
    name: 'Songs',
    prompts: [
      'What song would you put first on a road trip playlist?',
      'What song would you attempt at karaoke?',
      'What song would you want playing as you enter a room?',
      'What song would you play to get people onto a dance floor?',
      'What song would be funny to hear as an elevator cover?',
      'What song would you trust to wake you up in the morning?',
    ],
  },
  {
    name: 'Musical instruments',
    prompts: [
      'What instrument would you learn if lessons were free?',
      'What instrument would you add to a campfire singalong?',
      'What instrument would you want featured in your theme song?',
      'What instrument sounds great in a solo?',
      'What instrument would you give a friend as a surprise gift?',
      'What instrument would you try playing on a street corner?',
    ],
  },
  {
    name: 'Sports',
    prompts: [
      'What sport would you most like to watch from the front row?',
      'What sport would you try if a coach could teach you for a day?',
      'What sport would you play at a family reunion?',
      'What sport would you commentate on for a laugh?',
      'What sport would be most entertaining in fancy dress?',
      'What sport would you want to compete in as a video game?',
    ],
  },
  {
    name: 'Hobbies',
    prompts: [
      'What hobby would you pick up if you had a free Saturday every week?',
      'What hobby comes with the best things to show off afterward?',
      'What hobby would you teach a friend?',
      'What hobby would you keep doing if you lived alone for a month?',
      'What hobby would you like to get better at before next year?',
      'What hobby could turn into a good side job?',
    ],
  },
  {
    name: 'Jobs',
    prompts: [
      'What job would you try for a week if your bills were covered?',
      'What job would you want if you could pick your own hours?',
      'What job do you think would make for great stories at dinner?',
      'What job would suit you if you never had to use a computer?',
      'What job would you pick if you had to wear its uniform everywhere?',
      'What job would you choose as your character in a sitcom?',
    ],
  },
  {
    name: 'Countries',
    prompts: [
      'What country would you most like to visit for two weeks?',
      'What country would you take a food tour through?',
      'What country would you choose for a long train trip?',
      'What country would you visit for a festival or big celebration?',
      'What country would you visit mainly for its scenery?',
      'What country would you pick for a family reunion abroad?',
    ],
  },
  {
    name: 'Cities',
    prompts: [
      'What city would you spend a long weekend exploring?',
      'What city would you like to see from a rooftop at sunset?',
      'What city would you try living in for a year?',
      'What city would you use as the setting for a movie?',
      'What city would you visit just to explore its markets?',
      'What city would you take a friend to on their first big trip?',
    ],
  },
  {
    name: 'Animals',
    prompts: [
      'What animal would make the best mascot for your group?',
      'What animal would you most like to see up close?',
      'What animal would you make the star of a cartoon?',
      'What animal would you trust to be your guide in the woods?',
      'What animal would you put on a flag for your imaginary country?',
      'What animal would you want to trade places with for a day?',
    ],
  },
  {
    name: 'Imaginary powers',
    prompts: [
      'What superpower would you use to make daily chores easier?',
      'What superpower would you want during a camping trip?',
      'What superpower would you use to make traveling more fun?',
      'What superpower would you want for solving a mystery?',
      'What superpower would you use to impress people at a party?',
      'What superpower would make an ordinary workday more fun?',
    ],
  },
  {
    name: 'Shapes',
    prompts: [
      'What shape would you use for a new kind of pasta?',
      'What shape would you give a giant decorative pillow?',
      'What shape would you choose for a cookie cutter?',
      'What shape would you use for a tile pattern in a kitchen?',
      'What shape would you carve out of a bar of soap?',
      'What shape would you put at the center of a flag you designed?',
    ],
  },
  {
    name: 'Colors',
    prompts: [
      'What color would you paint your front door?',
      'What color would you pick for a bicycle you could spot from far away?',
      'What color would you use for a café logo?',
      'What color would you pick for a couch you have to keep for ten years?',
      'What color would you wear in a group photo?',
      'What color would you choose for your umbrella?',
    ],
  },
  {
    name: 'Plants and flowers',
    prompts: [
      'What plant would you put on a sunny windowsill?',
      'What plant would you give as a housewarming gift?',
      'What plant would you grow as the centerpiece of a patio?',
      'What plant would you put in a planter by your front door?',
      'What plant would you use to brighten up a plain kitchen?',
      'What plant would you buy for a tiny balcony garden?',
    ],
  },
  {
    name: 'Furniture',
    prompts: [
      'What piece of furniture would you splurge on first in a new home?',
      'What piece of furniture would you try to buy secondhand?',
      'What piece of furniture could you happily spend an afternoon restoring?',
      'What piece of furniture would you keep if you had to furnish a studio apartment?',
      'What piece of furniture would you lend to someone hosting a party?',
      'What piece of furniture would you most enjoy designing yourself?',
    ],
  },
  {
    name: 'Kitchen utensils and gadgets',
    prompts: [
      'What kitchen tool would you replace immediately if you lost it?',
      'What kitchen tool would you take to cook in a vacation rental?',
      'What kitchen tool would you give someone who just learned to cook?',
      'What kitchen tool would you bring to cook for a large crowd?',
      'What kitchen tool do you hate having to wash by hand?',
      'What kitchen tool would you upgrade if money were no object?',
    ],
  },
  {
    name: 'Clothing',
    prompts: [
      'What item of clothing do you always pack an extra of?',
      'What item of clothing would you happily borrow from a friend?',
      'What item of clothing makes the best souvenir?',
      'What item of clothing would you splurge on for comfort?',
      'What item of clothing would you hate to lose at a hotel?',
      'What piece of clothing would you borrow for a chilly outdoor party?',
    ],
  },
  {
    name: 'Portable personal items',
    prompts: [
      'What small item do you usually carry in a pocket or bag?',
      'What small item would you grab before a long train ride?',
      'What small item do you always misplace at the worst moment?',
      'What small item would you keep handy in a car?',
      'What small item would you lend to someone at an airport?',
      'What small item would you add to a care package for a traveler?',
    ],
  },
  {
    name: 'Morning clock times',
    prompts: [
      'What time of day would you wake up on your ideal day off?',
      'What time of day would you book a weekend breakfast reservation?',
      'What time of day are you usually ready to talk to people in the morning?',
      'What time of day would you set off for an early road trip?',
      'What time of day would you schedule a morning walk with a friend?',
      'What time would you get to a farmers market to beat the crowd?',
    ],
  },
  {
    name: 'Everyday waiting times',
    prompts: [
      'How many minutes would you wait in line for good coffee?',
      'How many minutes would you wait for a friend who is late to lunch?',
      'How many minutes would you wait at a bus stop before walking instead?',
      'How many minutes would you wait for a table at a favorite restaurant?',
      'How many minutes would you browse a shop while waiting for the rain to stop?',
      'How many minutes would you stay on hold to get a small refund?',
    ],
  },
  {
    name: 'Hours in a day',
    prompts: [
      'How many hours of sleep make you feel fully rested?',
      'How many hours would you spend at a theme park on your ideal visit?',
      'How many hours would you spend driving on the first day of a road trip?',
      'How many hours would you set aside for a full day at the beach?',
      'How many hours would you spend exploring a big museum?',
      'How many hours would you stay at a family get-together?',
    ],
  },
  {
    name: 'Small group sizes',
    prompts: [
      'How many people would you invite to a board game night?',
      'How many people would you want in your pub trivia team?',
      'How many people would you invite to a potluck in your home?',
      'How many people would you take on a weekend cabin trip?',
      'How many people would you want in a group for an escape room?',
      'How many people would you invite to share a restaurant table?',
    ],
  },
  {
    name: 'Whole days away',
    prompts: [
      'How many days would you spend on your ideal beach vacation?',
      'How many days would you spend exploring one new city?',
      'How many days would you stay at a mountain cabin?',
      'How many days would you travel before you started missing home?',
      'How many days off would make a road trip feel worth it?',
      'How many days would you spend staying with a close friend out of town?',
    ],
  },
]

export function drawOutlierQuestions(previousDraw) {
  const remainingBanks = previousDraw?.remainingBanks.length
    ? previousDraw.remainingBanks
    : OUTLIER_QUESTION_BANKS
  const candidates = remainingBanks.filter(bank => bank !== previousDraw?.bank)
  const bank = candidates[Math.floor(Math.random() * candidates.length)]
  const mainIndex = Math.floor(Math.random() * bank.prompts.length)
  const alternateIndex = Math.floor(Math.random() * (bank.prompts.length - 1))

  return {
    main: bank.prompts[mainIndex],
    outlier: bank.prompts[alternateIndex < mainIndex ? alternateIndex : alternateIndex + 1],
    bank,
    remainingBanks: remainingBanks.filter(candidate => candidate !== bank),
  }
}
