/* SmartCook – recipe data.
   Each step may carry a `label`, used to name a timer suggested from that step.
   Durations are detected from the step text itself (see SC.detectDuration). */
window.SC = window.SC || {};

SC.categories = ['All', 'Quick', 'Pasta', 'Soups', 'Rice', 'Vegan', 'Breakfast'];

SC.recipes = [
  {
    id: 'pasta', title: 'Creamy Tomato Pasta', time: 25, difficulty: 'Easy', serves: 2,
    tags: ['Pasta'], bg: ['#FFE1D2', '#FFC7AE'],
    blurb: 'A weeknight classic: garlicky tomato sauce made silky with a splash of cream.',
    ingredients: [
      { q: 200, u: 'g', n: 'spaghetti' },
      { q: 2, u: 'tbsp', n: 'olive oil' },
      { q: 2, u: '', n: 'garlic cloves, minced' },
      { q: 400, u: 'g', n: 'chopped tomatoes' },
      { q: 100, u: 'ml', n: 'cream' },
      { q: null, u: '', n: 'Salt, pepper and fresh basil' }
    ],
    steps: [
      { t: 'Bring a large pot of salted water to the boil.' },
      { t: 'Add the spaghetti and cook for 10 minutes. Meanwhile, heat the olive oil in a large pan.', label: 'Pasta' },
      { t: 'Add the garlic and fry for 1 minute. Pour in the tomatoes and simmer for 5 minutes.', label: 'Sauce' },
      { t: 'Stir the cream into the sauce and season with salt and pepper.' },
      { t: 'Before draining, scoop out half a cup of the pasta water.' },
      { t: 'Drain the spaghetti and add it to the sauce.' },
      { t: 'Toss for 1 minute, adding a splash of pasta water if the sauce is too thick.', label: 'Toss' },
      { t: 'Serve straight away, topped with fresh basil.' }
    ]
  },
  {
    id: 'soup', title: 'Chicken Noodle Soup', time: 40, difficulty: 'Medium', serves: 4,
    tags: ['Soups'], bg: ['#FFF0C9', '#FFDD8E'],
    blurb: 'Comforting broth with tender chicken, soft vegetables and egg noodles.',
    ingredients: [
      { q: 1, u: 'tbsp', n: 'vegetable oil' },
      { q: 1, u: '', n: 'onion, diced' },
      { q: 2, u: '', n: 'carrots, sliced' },
      { q: 2, u: '', n: 'celery sticks, sliced' },
      { q: 300, u: 'g', n: 'chicken breast' },
      { q: 1.5, u: 'l', n: 'chicken stock' },
      { q: 100, u: 'g', n: 'egg noodles' },
      { q: null, u: '', n: 'Salt, pepper and parsley' }
    ],
    steps: [
      { t: 'Heat the oil in a large pot over medium heat.' },
      { t: 'Add the onion, carrots and celery and cook for 5 minutes until soft.', label: 'Vegetables' },
      { t: 'Pour in the stock, add the whole chicken breast and bring to the boil.' },
      { t: 'Lower the heat and simmer for 20 minutes.', label: 'Soup' },
      { t: 'Lift out the chicken and shred it with two forks.' },
      { t: 'Add the noodles to the pot and cook for 6 minutes.', label: 'Noodles' },
      { t: 'Return the chicken, season to taste and serve with chopped parsley.' }
    ]
  },
  {
    id: 'salad', title: 'Greek Salad', time: 15, difficulty: 'Easy', serves: 2,
    tags: ['Quick'], bg: ['#E3F4D7', '#C5E6AE'],
    blurb: 'Crunchy vegetables, salty feta and olives with a simple oregano dressing.',
    ingredients: [
      { q: 3, u: '', n: 'ripe tomatoes' },
      { q: 1, u: '', n: 'cucumber' },
      { q: 0.5, u: '', n: 'red onion' },
      { q: 1, u: '', n: 'green pepper' },
      { q: 100, u: 'g', n: 'feta cheese' },
      { q: 12, u: '', n: 'black olives' },
      { q: 3, u: 'tbsp', n: 'olive oil' },
      { q: 1, u: 'tsp', n: 'dried oregano' }
    ],
    steps: [
      { t: 'Slice the red onion thinly and soak it in cold water for 5 minutes to soften it.', label: 'Onion' },
      { t: 'Cut the tomatoes into wedges and the cucumber into thick half-moons.' },
      { t: 'Slice the green pepper into thin rings.' },
      { t: 'Drain the onion and put all the vegetables and olives in a large bowl.' },
      { t: 'Place the feta on top, sprinkle with oregano, drizzle with olive oil and serve.' }
    ]
  },
  {
    id: 'pancakes', title: 'Fluffy Pancakes', time: 20, difficulty: 'Easy', serves: 2,
    tags: ['Breakfast', 'Quick'], bg: ['#FFE8C2', '#FBCB86'],
    blurb: 'Thick, soft American-style pancakes. Makes about eight.',
    ingredients: [
      { q: 150, u: 'g', n: 'plain flour' },
      { q: 1, u: 'tbsp', n: 'sugar' },
      { q: 2, u: 'tsp', n: 'baking powder' },
      { q: 1, u: 'pinch', n: 'salt' },
      { q: 1, u: '', n: 'egg' },
      { q: 200, u: 'ml', n: 'milk' },
      { q: 1, u: 'tbsp', n: 'butter, melted' },
      { q: null, u: '', n: 'Maple syrup and berries to serve' }
    ],
    steps: [
      { t: 'Whisk the flour, sugar, baking powder and salt in a large bowl.' },
      { t: 'In a jug, beat the egg with the milk and melted butter.' },
      { t: 'Pour the wet ingredients into the dry ones and stir until just combined. A few lumps are fine.' },
      { t: 'Let the batter rest for 5 minutes.', label: 'Batter' },
      { t: 'Heat a lightly oiled pan over medium heat. Pour in a small ladle of batter and cook for 2 minutes, until bubbles appear.', label: 'Pancake' },
      { t: 'Flip and cook for 1 more minute. Repeat with the rest of the batter and serve with syrup.', label: 'Flip' }
    ]
  },
  {
    id: 'friedrice', title: 'Egg Fried Rice', time: 20, difficulty: 'Easy', serves: 2,
    tags: ['Rice', 'Quick'], bg: ['#FFF3D6', '#F9DE9F'],
    blurb: 'The best use for yesterday’s rice. Ready in one wok.',
    ingredients: [
      { q: 300, u: 'g', n: 'cooked rice, cold' },
      { q: 2, u: '', n: 'eggs' },
      { q: 100, u: 'g', n: 'frozen peas' },
      { q: 1, u: '', n: 'carrot, diced' },
      { q: 2, u: '', n: 'spring onions, sliced' },
      { q: 2, u: 'tbsp', n: 'soy sauce' },
      { q: 1, u: 'tbsp', n: 'sesame oil' },
      { q: 1, u: 'tbsp', n: 'vegetable oil' }
    ],
    steps: [
      { t: 'Heat the vegetable oil in a wok over high heat.' },
      { t: 'Add the carrot and peas and stir-fry for 3 minutes.', label: 'Vegetables' },
      { t: 'Push the vegetables aside, crack in the eggs and scramble them for 1 minute.', label: 'Eggs' },
      { t: 'Add the cold rice and break up any clumps with a spatula.' },
      { t: 'Stir in the soy sauce and stir-fry for 4 minutes until the rice is hot.', label: 'Rice' },
      { t: 'Finish with the sesame oil and spring onions, then serve.' }
    ]
  },
  {
    id: 'curry', title: 'Chickpea Curry', time: 30, difficulty: 'Easy', serves: 3,
    tags: ['Vegan'], bg: ['#FFE9C7', '#F7C77A'],
    blurb: 'A mild, creamy coconut curry with spinach. Fully plant-based.',
    ingredients: [
      { q: 1, u: 'tbsp', n: 'vegetable oil' },
      { q: 1, u: '', n: 'onion, chopped' },
      { q: 2, u: '', n: 'garlic cloves, minced' },
      { q: 1, u: 'tbsp', n: 'fresh ginger, grated' },
      { q: 2, u: 'tbsp', n: 'curry paste' },
      { q: 400, u: 'g', n: 'chickpeas, drained' },
      { q: 400, u: 'ml', n: 'coconut milk' },
      { q: 100, u: 'g', n: 'baby spinach' },
      { q: 1, u: '', n: 'lime' }
    ],
    steps: [
      { t: 'Heat the oil in a deep pan and fry the onion for 5 minutes until soft.', label: 'Onion' },
      { t: 'Add the garlic and ginger and cook for 1 minute.', label: 'Garlic' },
      { t: 'Stir in the curry paste and cook for 1 more minute until fragrant.', label: 'Paste' },
      { t: 'Add the chickpeas and coconut milk and bring to a gentle boil.' },
      { t: 'Simmer for 15 minutes, stirring occasionally.', label: 'Curry' },
      { t: 'Stir in the spinach until it wilts.' },
      { t: 'Squeeze in the lime juice and serve with rice or flatbread.' }
    ]
  },
  {
    id: 'plov', title: 'Uzbek-style Plov', time: 75, difficulty: 'Medium', serves: 4,
    tags: ['Rice'], bg: ['#FFE4CC', '#F5B98A'],
    blurb: 'Golden rice slow-cooked over meat, carrots and a whole head of garlic.',
    ingredients: [
      { q: 500, u: 'g', n: 'lamb or beef, cubed' },
      { q: 3, u: 'tbsp', n: 'vegetable oil' },
      { q: 2, u: '', n: 'onions, sliced' },
      { q: 3, u: '', n: 'carrots, cut into matchsticks' },
      { q: 400, u: 'g', n: 'long-grain rice, rinsed' },
      { q: 1, u: '', n: 'whole garlic bulb' },
      { q: 1, u: 'tsp', n: 'ground cumin' },
      { q: 1, u: 'tsp', n: 'salt' },
      { q: 700, u: 'ml', n: 'hot water' }
    ],
    steps: [
      { t: 'Heat the oil in a heavy pot over high heat.' },
      { t: 'Brown the meat for 8 minutes, turning until every side is coloured.', label: 'Meat' },
      { t: 'Add the onions and fry for 5 minutes until golden.', label: 'Onions' },
      { t: 'Add the carrots and cumin and cook for 7 minutes, stirring gently.', label: 'Carrots' },
      { t: 'Pour in half of the hot water, add the salt and simmer for 20 minutes.', label: 'Broth' },
      { t: 'Spread the rice evenly on top without stirring, then pour in the rest of the water.' },
      { t: 'Push the garlic bulb into the centre, cover and cook on low heat for 25 minutes.', label: 'Plov' },
      { t: 'Let it rest for 10 minutes, then mix gently and serve.', label: 'Rest' }
    ]
  },
  {
    id: 'toast', title: 'Avocado Toast', time: 10, difficulty: 'Easy', serves: 1,
    tags: ['Breakfast', 'Quick', 'Vegan'], bg: ['#E6F2D3', '#C9E2A3'],
    blurb: 'Crisp sourdough, creamy avocado and a little chilli heat.',
    ingredients: [
      { q: 2, u: '', n: 'slices of sourdough' },
      { q: 1, u: '', n: 'ripe avocado' },
      { q: 0.5, u: '', n: 'lemon' },
      { q: 1, u: 'pinch', n: 'chilli flakes' },
      { q: 1, u: 'tsp', n: 'olive oil' },
      { q: null, u: '', n: 'Salt and pepper' }
    ],
    steps: [
      { t: 'Toast the bread for 3 minutes until golden.', label: 'Toast' },
      { t: 'Mash the avocado with the lemon juice, salt and pepper.' },
      { t: 'Spread the avocado thickly on the toast.' },
      { t: 'Drizzle with olive oil and finish with chilli flakes.' }
    ]
  }
];

/* "Quick" = 20 minutes or less, in addition to explicit tags */
SC.recipes.forEach(r => { if (r.time <= 20 && !r.tags.includes('Quick')) r.tags.push('Quick'); });
