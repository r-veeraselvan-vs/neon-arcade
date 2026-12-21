(function (global) {
  'use strict';

  const PTS = [30, 24, 18, 13, 8, 4, 2, 1];

  function q(category, prompt, list) {
    return {
      category,
      prompt,
      answers: list.map((entry, idx) => {
        const parts = Array.isArray(entry) ? entry : [entry];
        return {
          text: parts[0],
          aliases: parts.slice(1),
          points: PTS[idx] || 1,
        };
      }),
    };
  }

  const QUESTIONS = [
    // 1. Everyday Life (16)
    q('Everyday Life', 'Name something people check first thing in the morning', [['Phone', 'smartphone', 'mobile'], 'Clock', 'Email', 'Weather', 'Messages', 'Mirror', 'News', 'Calendar']),
    q('Everyday Life', 'Name something you always carry in your pocket or bag', [['Phone', 'mobile'], 'Keys', 'Wallet', ['Money', 'cash'], 'Earbuds', 'Lip balm', 'Tissues', 'Pen']),
    q('Everyday Life', 'Name a chore people love to put off', ['Dishes', 'Laundry', 'Vacuuming', ['Cleaning bathroom', 'bathroom'], 'Mowing lawn', 'Taking out trash', 'Dusting', 'Ironing']),
    q('Everyday Life', 'Name something people lose inside their house', ['Keys', 'Remote', 'Phone', 'Glasses', 'Wallet', 'Socks', 'Charger', 'Earbuds']),
    q('Everyday Life', 'Name a reason someone might be late for work', ['Traffic', 'Overslept', 'Flat tire', 'Weather', 'Public transit', 'Lost keys', 'Kids', 'Coffee stop']),
    q('Everyday Life', 'Name something you see in almost every living room', [['Sofa', 'couch'], 'TV', 'Coffee table', 'Lamp', 'Rug', 'Pillow', 'Bookshelf', 'Curtains']),
    q('Everyday Life', 'Name something people do while waiting in line', [['Check phone', 'phone'], 'Listen to music', 'People watch', 'Check time', 'Talk', 'Read', 'Yawn', 'Daydream']),
    q('Everyday Life', 'Name something you plug in to charge', ['Phone', 'Laptop', 'Tablet', 'Smartwatch', 'Earbuds', 'Camera', 'Controller', 'Speaker']),
    q('Everyday Life', 'Name a room in a house that gets messy fastest', ['Kitchen', 'Bedroom', 'Bathroom', 'Living room', 'Garage', 'Playroom', 'Hallway', 'Office']),
    q('Everyday Life', 'Name something people buy every week at the store', ['Milk', 'Bread', 'Eggs', 'Fruit', 'Vegetables', 'Coffee', 'Snacks', 'Water']),
    q('Everyday Life', 'Name something you do before going to sleep', ['Brush teeth', 'Set alarm', 'Check phone', 'Read', 'Turn off lights', 'Drink water', 'Wash face', 'Lock doors']),
    q('Everyday Life', 'Name something people keep on a nightstand', ['Lamp', 'Phone', 'Alarm clock', 'Water', 'Book', 'Glasses', 'Charger', 'Tissues']),
    q('Everyday Life', 'Name a sound that wakes people up at night', ['Alarm', 'Thunder', 'Dog barking', 'Phone', 'Siren', 'Rain', 'Snoring', 'Doorbell']),
    q('Everyday Life', 'Name something people forget to bring on a trip', ['Toothbrush', 'Charger', 'Socks', 'Sunglasses', 'Underwear', 'Sunscreen', 'Passport', 'Headphones']),
    q('Everyday Life', 'Name something you open with a key', ['Door', 'Car', 'Padlock', 'Mailbox', 'Safe', 'Suitcase', 'Diary', 'Cabinet']),
    q('Everyday Life', 'Name something people hang on a wall', ['Picture', 'Clock', 'Mirror', 'Calendar', 'Poster', 'TV', 'Coat', 'Shelf']),

    // 2. Food & Drinks (16)
    q('Food & Drinks', 'Name a popular pizza topping', ['Pepperoni', 'Cheese', 'Mushrooms', 'Sausage', 'Onions', 'Peppers', 'Olives', 'Pineapple']),
    q('Food & Drinks', 'Name something people drink with breakfast', ['Coffee', 'Orange juice', 'Tea', 'Milk', 'Water', 'Smoothie', 'Apple juice', 'Hot chocolate']),
    q('Food & Drinks', 'Name a classic ice cream flavor', ['Vanilla', 'Chocolate', 'Strawberry', 'Mint chip', 'Cookies and cream', 'Rocky road', 'Mango', 'Pistachio']),
    q('Food & Drinks', 'Name a fruit that is usually red', ['Apple', 'Strawberry', 'Cherry', 'Watermelon', 'Raspberry', 'Tomato', 'Pomegranate', 'Cranberry']),
    q('Food & Drinks', 'Name something you put on a burger', ['Cheese', 'Ketchup', 'Lettuce', 'Tomato', 'Onions', 'Pickles', 'Mustard', 'Mayo']),
    q('Food & Drinks', 'Name a popular snack for movie night', ['Popcorn', 'Chips', 'Candy', 'Nachos', 'Pretzels', 'Chocolate', 'Soda', 'Ice cream']),
    q('Food & Drinks', 'Name a yellow food', ['Banana', 'Lemon', 'Corn', 'Cheese', 'Pineapple', 'Butter', 'Egg yolk', 'Squash']),
    q('Food & Drinks', 'Name something people bake in an oven', ['Cake', 'Cookies', 'Bread', 'Pizza', 'Pie', 'Muffins', 'Brownies', 'Chicken']),
    q('Food & Drinks', 'Name a spice or seasoning on a kitchen table', ['Salt', 'Pepper', 'Garlic', 'Chili', 'Oregano', 'Cinnamon', 'Paprika', 'Sugar']),
    q('Food & Drinks', 'Name a type of pasta', ['Spaghetti', 'Penne', 'Macaroni', 'Fettuccine', 'Lasagna', 'Ravioli', 'Fusilli', 'Linguine']),
    q('Food & Drinks', 'Name a cold drink on a hot summer day', ['Lemonade', 'Iced tea', 'Water', 'Soda', 'Smoothie', 'Milkshake', 'Juice', 'Iced coffee']),
    q('Food & Drinks', 'Name something you eat with a spoon', ['Soup', 'Cereal', 'Ice cream', 'Yogurt', 'Oatmeal', 'Pudding', 'Rice', 'Chili']),
    q('Food & Drinks', 'Name a sandwich filling', ['Cheese', 'Turkey', 'Ham', 'Chicken', 'Peanut butter', 'Tuna', 'Egg', 'Bacon']),
    q('Food & Drinks', 'Name a vegetable people put in salad', ['Lettuce', 'Tomato', 'Cucumber', 'Carrot', 'Onion', 'Spinach', 'Pepper', 'Avocado']),
    q('Food & Drinks', 'Name a dessert served at birthday parties', ['Cake', 'Ice cream', 'Cupcakes', 'Cookies', 'Brownies', 'Pie', 'Donuts', 'Candy']),
    q('Food & Drinks', 'Name something people dip into sauce', ['Fries', 'Chips', 'Chicken nuggets', 'Bread', 'Veggies', 'Wings', 'Pretzels', 'Dumplings']),

    // 3. Animals & Nature (16)
    q('Animals & Nature', 'Name a common household pet', ['Dog', 'Cat', 'Fish', 'Bird', 'Hamster', 'Rabbit', 'Turtle', 'Guinea pig']),
    q('Animals & Nature', 'Name an animal you see at a farm', ['Cow', 'Pig', 'Chicken', 'Horse', 'Sheep', 'Goat', 'Duck', 'Donkey']),
    q('Animals & Nature', 'Name a large animal you see at a zoo', ['Elephant', 'Lion', 'Giraffe', 'Bear', 'Tiger', 'Hippo', 'Rhino', 'Zebra']),
    q('Animals & Nature', 'Name an animal that lives in the ocean', ['Whale', 'Shark', 'Dolphin', 'Octopus', 'Fish', 'Sea turtle', 'Crab', 'Jellyfish']),
    q('Animals & Nature', 'Name a bird that cannot fly', ['Penguin', 'Ostrich', 'Emu', 'Kiwi', 'Cassowary', 'Flamingo', 'Peacock', 'Chicken']),
    q('Animals & Nature', 'Name an insect you see in a garden', ['Butterfly', 'Bee', 'Ant', 'Ladybug', 'Beetle', 'Grasshopper', 'Dragonfly', 'Mosquito']),
    q('Animals & Nature', 'Name a part of a tree', ['Leaf', 'Branch', 'Trunk', 'Root', 'Bark', 'Twig', 'Crown', 'Seed']),
    q('Animals & Nature', 'Name a popular flower', ['Rose', 'Sunflower', 'Tulip', 'Daisy', 'Lily', 'Orchid', 'Lotus', 'Jasmine']),
    q('Animals & Nature', 'Name an animal known for being very fast', ['Cheetah', 'Falcon', 'Horse', 'Gazelle', 'Greyhound', 'Ostrich', 'Rabbit', 'Dolphin']),
    q('Animals & Nature', 'Name an animal with stripes', ['Zebra', 'Tiger', 'Bee', 'Skunk', 'Chipmunk', 'Clownfish', 'Lemur', 'Hyena']),
    q('Animals & Nature', 'Name something you find on a beach', ['Sand', 'Seashells', 'Water', 'Crabs', 'Rocks', 'Towel', 'Umbrella', 'Seaweed']),
    q('Animals & Nature', 'Name an animal that hibernates in winter', ['Bear', 'Hedgehog', 'Bat', 'Frog', 'Snake', 'Groundhog', 'Turtle', 'Squirrel']),
    q('Animals & Nature', 'Name a natural landform', ['Mountain', 'Valley', 'Island', 'Canyon', 'Desert', 'Volcano', 'Waterfall', 'Cave']),
    q('Animals & Nature', 'Name a nocturnal animal', ['Owl', 'Bat', 'Raccoon', 'Fox', 'Hedgehog', 'Cat', 'Moth', 'Firefly']),
    q('Animals & Nature', 'Name a green animal', ['Frog', 'Turtle', 'Crocodile', 'Snake', 'Lizard', 'Parrot', 'Grasshopper', 'Caterpillar']),
    q('Animals & Nature', 'Name something that grows underground', ['Potato', 'Carrot', 'Onion', 'Peanut', 'Radish', 'Beet', 'Garlic', 'Ginger']),

    // 4. Travel & Places (16)
    q('Travel & Places', 'Name something you see at an airport', ['Airplane', 'Luggage', 'Security', 'Passengers', 'Ticket counter', 'Pilot', 'Runway', 'Gate']),
    q('Travel & Places', 'Name a famous world capital city', ['Paris', 'London', 'Tokyo', 'Rome', 'Washington', 'Berlin', 'Madrid', 'Ottawa']),
    q('Travel & Places', 'Name a mode of public transportation', ['Bus', 'Train', 'Subway', 'Taxi', 'Tram', 'Ferry', 'Airplane', 'Shuttle']),
    q('Travel & Places', 'Name something you pack for a beach vacation', ['Swimsuit', 'Sunscreen', 'Towel', 'Sunglasses', 'Flip flops', 'Hat', 'Camera', 'Book']),
    q('Travel & Places', 'Name a place people stay while traveling', ['Hotel', 'Motel', 'Resort', 'Hostel', 'Cabin', 'Tent', 'Villa', 'Apartment']),
    q('Travel & Places', 'Name something you see on a highway', ['Cars', 'Trucks', 'Road signs', 'Exit ramp', 'Bridge', 'Rest stop', 'Speed limit', 'Police']),
    q('Travel & Places', 'Name a place where people have to be quiet', ['Library', 'Hospital', 'Movie theater', 'Museum', 'Classroom', 'Temple', 'Courtroom', 'Reading room']),
    q('Travel & Places', 'Name a continent', ['Asia', 'Africa', 'Europe', 'North America', 'South America', 'Australia', 'Antarctica', 'Oceania']),
    q('Travel & Places', 'Name something you find in a hotel room', ['Bed', 'TV', 'Towel', 'Pillow', 'Lamp', 'Desk', 'Phone', 'Mirror']),
    q('Travel & Places', 'Name a popular tourist attraction type', ['Museum', 'Beach', 'Theme park', 'Monument', 'Castle', 'National park', 'Zoo', 'Aquarium']),
    q('Travel & Places', 'Name something you check before booking a flight', ['Price', 'Dates', 'Baggage', 'Layovers', 'Airline', 'Departure time', 'Seat', 'Reviews']),
    q('Travel & Places', 'Name a place people visit on weekends', ['Mall', 'Park', 'Beach', 'Cinema', 'Restaurant', 'Zoo', 'Museum', 'Gym']),
    q('Travel & Places', 'Name something you need for camping', ['Tent', 'Sleeping bag', 'Flashlight', 'Matches', 'Water', 'Food', 'Bug spray', 'Backpack']),
    q('Travel & Places', 'Name a country known for islands', ['Japan', 'Indonesia', 'Philippines', 'Greece', 'Maldives', 'Bahamas', 'Iceland', 'New Zealand']),
    q('Travel & Places', 'Name something found at a train station', ['Tracks', 'Platform', 'Ticket machine', 'Clock', 'Bench', 'Schedule', 'Passengers', 'Conductors']),
    q('Travel & Places', 'Name a place with lots of sand', ['Beach', 'Desert', 'Playground', 'Sandbox', 'Dunes', 'Volleyball court', 'Island', 'Golf bunker']),

    // 5. Science & Space (16)
    q('Science & Space', 'Name a planet in our solar system', ['Earth', 'Mars', 'Jupiter', 'Saturn', 'Venus', 'Mercury', 'Uranus', 'Neptune']),
    q('Science & Space', 'Name something you see in the night sky', ['Moon', 'Stars', 'Planets', 'Comet', 'Satellite', 'Milky Way', 'Shooting star', 'Clouds']),
    q('Science & Space', 'Name a tool used in a science lab', ['Microscope', 'Beaker', 'Test tube', 'Bunsen burner', 'Pipette', 'Thermometer', 'Scale', 'Goggles']),
    q('Science & Space', 'Name a source of renewable energy', ['Solar', 'Wind', 'Hydro', 'Geothermal', 'Tidal', 'Biomass', 'Water', 'Sun']),
    q('Science & Space', 'Name a chemical element', ['Oxygen', 'Hydrogen', 'Carbon', 'Gold', 'Iron', 'Helium', 'Nitrogen', 'Silver']),
    q('Science & Space', 'Name a part of the human body', ['Heart', 'Brain', 'Lungs', 'Stomach', 'Hands', 'Eyes', 'Liver', 'Skin']),
    q('Science & Space', 'Name a state of matter', ['Solid', 'Liquid', 'Gas', 'Plasma', 'Ice', 'Steam', 'Water', 'Vapor']),
    q('Science & Space', 'Name something astronauts use in space', ['Spacesuit', 'Helmet', 'Rocket', 'Oxygen tank', 'Space station', 'Tether', 'Freeze dried food', 'Radio']),
    q('Science & Space', 'Name a unit of measurement', ['Meter', 'Kilogram', 'Second', 'Liter', 'Inch', 'Mile', 'Gram', 'Celsius']),
    q('Science & Space', 'Name a famous scientist in history', ['Einstein', 'Newton', 'Curie', 'Galileo', 'Darwin', 'Tesla', 'Hawking', 'Edison']),
    q('Science & Space', 'Name something that uses magnets', ['Compass', 'Fridge', 'Speaker', 'Motor', 'Train', 'MRI', 'Hard drive', 'Door latch']),
    q('Science & Space', 'Name a type of rock or mineral', ['Granite', 'Quartz', 'Diamond', 'Marble', 'Limestone', 'Gold', 'Sandstone', 'Obsidian']),
    q('Science & Space', 'Name a gas in Earths atmosphere', ['Nitrogen', 'Oxygen', 'Carbon dioxide', 'Argon', 'Water vapor', 'Helium', 'Neon', 'Methane']),
    q('Science & Space', 'Name something that orbits Earth', ['Moon', 'Satellite', 'Space station', 'Telescope', 'Space junk', 'Weather probe', 'GPS', 'Shuttle']),
    q('Science & Space', 'Name a branch of science', ['Physics', 'Chemistry', 'Biology', 'Astronomy', 'Geology', 'Botany', 'Zoology', 'Ecology']),
    q('Science & Space', 'Name something that produces light', ['Sun', 'Bulb', 'Candle', 'Fire', 'Flashlight', 'Laser', 'Firefly', 'Stars']),

    // 6. Sports & Games (16)
    q('Sports & Games', 'Name a sport played with a round ball', ['Soccer', 'Basketball', 'Tennis', 'Baseball', 'Golf', 'Volleyball', 'Bowling', 'Table tennis']),
    q('Sports & Games', 'Name a classic board game', ['Chess', 'Checkers', 'Scrabble', 'Monopoly', 'Backgammon', 'Clue', 'Ludo', 'Risk']),
    q('Sports & Games', 'Name something you see at a soccer match', ['Ball', 'Goal', 'Referee', 'Players', 'Fans', 'Whistle', 'Yellow card', 'Scoreboard']),
    q('Sports & Games', 'Name a Summer Olympic sport', ['Swimming', 'Running', 'Gymnastics', 'Basketball', 'Tennis', 'Cycling', 'Boxing', 'Archery']),
    q('Sports & Games', 'Name a Winter sport', ['Skiing', 'Ice hockey', 'Figure skating', 'Snowboarding', 'Curling', 'Sledding', 'Bobsled', 'Speed skating']),
    q('Sports & Games', 'Name a piece of sports equipment', ['Ball', 'Bat', 'Racket', 'Helmet', 'Glove', 'Net', 'Whistle', 'Shoes']),
    q('Sports & Games', 'Name a sport played on a court', ['Basketball', 'Tennis', 'Volleyball', 'Badminton', 'Squash', 'Pickleball', 'Handball', 'Racquetball']),
    q('Sports & Games', 'Name a chess piece', ['King', 'Queen', 'Rook', 'Bishop', 'Knight', 'Pawn', 'Castle', 'Horse']),
    q('Sports & Games', 'Name a card game', ['Poker', 'Uno', 'Solitaire', 'Rummy', 'Blackjack', 'Bridge', 'Hearts', 'Go Fish']),
    q('Sports & Games', 'Name something a referee uses', ['Whistle', 'Cards', 'Stopwatch', 'Flag', 'Microphone', 'Coin', 'Rulebook', 'Headset']),
    q('Sports & Games', 'Name a water sport', ['Swimming', 'Surfing', 'Rowing', 'Water polo', 'Diving', 'Kayaking', 'Sailing', 'Wakeboarding']),
    q('Sports & Games', 'Name a sport where players wear helmets', ['Football', 'Baseball', 'Hockey', 'Cycling', 'Cricket', 'Racing', 'Lacrosse', 'Skateboarding']),
    q('Sports & Games', 'Name something you find in a gym', ['Treadmill', 'Weights', 'Dumbbells', 'Mat', 'Bike', 'Mirror', 'Bench', 'Jump rope']),
    q('Sports & Games', 'Name a video game genre', ['Action', 'Puzzle', 'Racing', 'Adventure', 'Strategy', 'Sports', 'RPG', 'Platformer']),
    q('Sports & Games', 'Name a martial art', ['Karate', 'Judo', 'Taekwondo', 'Kung fu', 'Boxing', 'Jiu jitsu', 'Wrestling', 'Aikido']),
    q('Sports & Games', 'Name an arcade game classic', ['Tetris', 'Pac-Man', 'Snake', 'Pinball', 'Space Invaders', 'Pong', 'Breakout', 'Asteroids']),

    // 7. Music & Arts (16)
    q('Music & Arts', 'Name a musical instrument with strings', ['Guitar', 'Violin', 'Piano', 'Cello', 'Harp', 'Ukulele', 'Banjo', 'Bass']),
    q('Music & Arts', 'Name a popular music genre', ['Pop', 'Rock', 'Hip hop', 'Jazz', 'Classical', 'Country', 'Electronic', 'Blues']),
    q('Music & Arts', 'Name something an artist uses to paint', ['Brush', 'Canvas', 'Paint', 'Palette', 'Easel', 'Water', 'Pencil', 'Apron']),
    q('Music & Arts', 'Name a percussion instrument', ['Drums', 'Tambourine', 'Xylophone', 'Cymbals', 'Triangle', 'Maracas', 'Bongos', 'Gong']),
    q('Music & Arts', 'Name a primary or secondary color', ['Red', 'Blue', 'Yellow', 'Green', 'Orange', 'Purple', 'Cyan', 'Magenta']),
    q('Music & Arts', 'Name something you see at a concert', ['Stage', 'Microphone', 'Crowd', 'Lights', 'Speakers', 'Band', 'Security', 'Tickets']),
    q('Music & Arts', 'Name a type of dance', ['Ballet', 'Salsa', 'Hip hop', 'Tango', 'Waltz', 'Jazz', 'Breakdance', 'Tap']),
    q('Music & Arts', 'Name a wind instrument', ['Flute', 'Trumpet', 'Saxophone', 'Clarinet', 'Trombone', 'Oboe', 'Harmonica', 'Tuba']),
    q('Music & Arts', 'Name something a photographer carries', ['Camera', 'Lens', 'Tripod', 'Memory card', 'Battery', 'Flash', 'Bag', 'Strap']),
    q('Music & Arts', 'Name a material used for sculpting', ['Clay', 'Marble', 'Wood', 'Bronze', 'Stone', 'Ice', 'Metal', 'Plaster']),
    q('Music & Arts', 'Name something you find in a theater', ['Stage', 'Seats', 'Curtains', 'Screen', 'Lights', 'Popcorn', 'Actors', 'Ticket booth']),
    q('Music & Arts', 'Name a famous classical composer', ['Mozart', 'Beethoven', 'Bach', 'Chopin', 'Vivaldi', 'Tchaikovsky', 'Handel', 'Brahms']),
    q('Music & Arts', 'Name a geometric shape used in design', ['Circle', 'Square', 'Triangle', 'Rectangle', 'Hexagon', 'Star', 'Oval', 'Diamond']),
    q('Music & Arts', 'Name something musicians read while playing', ['Sheet music', 'Notes', 'Chords', 'Lyrics', 'Tabs', 'Tempo', 'Score', 'Beat']),
    q('Music & Arts', 'Name a craft hobby', ['Knitting', 'Origami', 'Pottery', 'Drawing', 'Sewing', 'Woodworking', 'Painting', 'Scrapbooking']),
    q('Music & Arts', 'Name a style of movie', ['Comedy', 'Action', 'Drama', 'Sci-fi', 'Horror', 'Animation', 'Thriller', 'Mystery']),

    // 8. Tech & Gadgets (16)
    q('Tech & Gadgets', 'Name a part of a computer', ['CPU', 'Monitor', 'Keyboard', 'Mouse', 'RAM', 'Hard drive', 'Motherboard', 'Graphics card']),
    q('Tech & Gadgets', 'Name an app people use every day', ['Messages', 'Browser', 'Maps', 'Camera', 'Music', 'Email', 'Clock', 'Calendar']),
    q('Tech & Gadgets', 'Name something you do with a smartphone', ['Call', 'Text', 'Take photos', 'Browse', 'Play games', 'Watch videos', 'Navigate', 'Listen to music']),
    q('Tech & Gadgets', 'Name a popular web browser', ['Chrome', 'Firefox', 'Safari', 'Edge', 'Opera', 'Brave', 'Vivaldi', 'Tor']),
    q('Tech & Gadgets', 'Name a wireless device', ['Phone', 'Headphones', 'Mouse', 'Keyboard', 'Speaker', 'Smartwatch', 'Router', 'Printer']),
    q('Tech & Gadgets', 'Name a programming language', ['JavaScript', 'Python', 'Java', 'C++', 'HTML', 'CSS', 'TypeScript', 'Rust']),
    q('Tech & Gadgets', 'Name something you need to connect to Wi-Fi', ['Password', 'Router', 'Device', 'Signal', 'Network name', 'Modem', 'Antenna', 'Electricity']),
    q('Tech & Gadgets', 'Name a type of cable or connector', ['USB', 'HDMI', 'Lightning', 'Ethernet', 'Audio jack', 'Power cord', 'VGA', 'DisplayPort']),
    q('Tech & Gadgets', 'Name something stored in cloud storage', ['Photos', 'Documents', 'Videos', 'Backups', 'Music', 'Contacts', 'Notes', 'Projects']),
    q('Tech & Gadgets', 'Name a wearable tech device', ['Smartwatch', 'Fitness tracker', 'Earbuds', 'VR headset', 'Smart glasses', 'Heart monitor', 'Ring', 'Hearing aid']),
    q('Tech & Gadgets', 'Name a key on a computer keyboard', ['Enter', 'Spacebar', 'Shift', 'Escape', 'Backspace', 'Tab', 'Control', 'Caps Lock']),
    q('Tech & Gadgets', 'Name something a smart home can control', ['Lights', 'Thermostat', 'Locks', 'Cameras', 'Speakers', 'Blinds', 'Vacuum', 'TV']),
    q('Tech & Gadgets', 'Name a way to unlock a modern phone', ['Fingerprint', 'Face ID', 'PIN', 'Pattern', 'Password', 'Voice', 'Swipe', 'Smartwatch']),
    q('Tech & Gadgets', 'Name an operating system', ['Windows', 'macOS', 'Linux', 'Android', 'iOS', 'ChromeOS', 'Ubuntu', 'Unix']),
    q('Tech & Gadgets', 'Name a file format', ['PDF', 'JPG', 'PNG', 'MP3', 'MP4', 'ZIP', 'TXT', 'HTML']),
    q('Tech & Gadgets', 'Name something you see on a browser tab', ['Icon', 'Title', 'Close button', 'Loading spinner', 'Mute icon', 'URL', 'Star', 'Pin']),

    // 9. School & Work (16)
    q('School & Work', 'Name something on a student desk', ['Pencil', 'Notebook', 'Laptop', 'Eraser', 'Book', 'Pen', 'Ruler', 'Water bottle']),
    q('School & Work', 'Name a school subject', ['Math', 'Science', 'History', 'English', 'Art', 'Music', 'Geography', 'Computer science']),
    q('School & Work', 'Name a job where people wear a uniform', ['Police', 'Doctor', 'Firefighter', 'Pilot', 'Nurse', 'Chef', 'Soldier', 'Mail carrier']),
    q('School & Work', 'Name something you use in an office', ['Computer', 'Printer', 'Desk', 'Chair', 'Phone', 'Stapler', 'Pen', 'Sticky notes']),
    q('School & Work', 'Name something found in a backpack', ['Books', 'Laptop', 'Pens', 'Notebook', 'Lunch', 'Water bottle', 'Charger', 'Keys']),
    q('School & Work', 'Name a reason people have a meeting', ['Planning', 'Updates', 'Brainstorming', 'Review', 'Training', 'Budget', 'Problem solving', 'Interview']),
    q('School & Work', 'Name a tool a carpenter uses', ['Hammer', 'Saw', 'Drill', 'Tape measure', 'Level', 'Screwdriver', 'Sandpaper', 'Nails']),
    q('School & Work', 'Name something written on a resume', ['Name', 'Experience', 'Education', 'Skills', 'Email', 'Phone', 'Projects', 'References']),
    q('School & Work', 'Name a place in a school', ['Classroom', 'Library', 'Cafeteria', 'Gym', 'Playground', 'Office', 'Lab', 'Hallway']),
    q('School & Work', 'Name something a teacher uses', ['Whiteboard', 'Marker', 'Laptop', 'Projector', 'Book', 'Red pen', 'Pointer', 'Gradebook']),
    q('School & Work', 'Name a career in healthcare', ['Doctor', 'Nurse', 'Dentist', 'Pharmacist', 'Surgeon', 'Therapist', 'Paramedic', 'Vet']),
    q('School & Work', 'Name something you use to organize tasks', ['Calendar', 'To-do list', 'Sticky notes', 'Planner', 'App', 'Spreadsheet', 'Whiteboard', 'Alarm']),
    q('School & Work', 'Name a math symbol', ['Plus', 'Minus', 'Equals', 'Multiply', 'Divide', 'Percent', 'Pi', 'Greater than']),
    q('School & Work', 'Name something people drink at work', ['Coffee', 'Water', 'Tea', 'Soda', 'Juice', 'Energy drink', 'Smoothie', 'Hot chocolate']),
    q('School & Work', 'Name a type of test or exam', ['Multiple choice', 'Essay', 'Pop quiz', 'Final', 'Oral', 'Practical', 'Driving test', 'Eye exam']),
    q('School & Work', 'Name something you staple or clip together', ['Paper', 'Reports', 'Homework', 'Receipts', 'Contracts', 'Notes', 'Tickets', 'Forms']),

    // 10. Weather & Seasons (16)
    q('Weather & Seasons', 'Name something people wear when it rains', ['Raincoat', 'Boots', 'Hoodie', 'Umbrella', 'Jacket', 'Hat', 'Poncho', 'Waterproof shoes']),
    q('Weather & Seasons', 'Name a type of severe weather', ['Hurricane', 'Tornado', 'Thunderstorm', 'Blizzard', 'Flood', 'Heatwave', 'Hailstorm', 'Drought']),
    q('Weather & Seasons', 'Name something you see in winter', ['Snow', 'Ice', 'Coats', 'Snowman', 'Fireplace', 'Hot cocoa', 'Scarf', 'Gloves']),
    q('Weather & Seasons', 'Name something associated with summer', ['Sun', 'Beach', 'Ice cream', 'Swimming', 'Vacation', 'Shorts', 'Sunglasses', 'Barbecue']),
    q('Weather & Seasons', 'Name something that happens in autumn', ['Leaves fall', 'Cooler weather', 'Harvest', 'Pumpkins', 'School starts', 'Sweaters', 'Wind', 'Rain']),
    q('Weather & Seasons', 'Name something you see in spring', ['Flowers', 'Rain', 'Rainbow', 'Birds', 'Green leaves', 'Butterflies', 'Allergies', 'Gardens']),
    q('Weather & Seasons', 'Name a cloud or sky phenomenon', ['Rainbow', 'Lightning', 'Thunder', 'Sunset', 'Sunrise', 'Fog', 'Halo', 'Aurora']),
    q('Weather & Seasons', 'Name something that blows in the wind', ['Leaves', 'Hair', 'Flags', 'Kites', 'Trees', 'Dust', 'Paper', 'Windmill']),
    q('Weather & Seasons', 'Name something you check in a weather forecast', ['Temperature', 'Rain chance', 'Wind', 'Humidity', 'UV index', 'Sunrise', 'Radar', 'Storms']),
    q('Weather & Seasons', 'Name something that melts', ['Ice', 'Snow', 'Ice cream', 'Butter', 'Chocolate', 'Cheese', 'Candle', 'Popsicle']),
    q('Weather & Seasons', 'Name a warm drink for cold days', ['Hot chocolate', 'Coffee', 'Tea', 'Apple cider', 'Soup', 'Warm milk', 'Chai', 'Latte']),
    q('Weather & Seasons', 'Name a winter accessory', ['Scarf', 'Gloves', 'Beanie', 'Boots', 'Coat', 'Earmuffs', 'Thick socks', 'Sweater']),
    q('Weather & Seasons', 'Name something people do on a sunny day', ['Walk', 'Swim', 'Picnic', 'Play sports', 'Garden', 'Cycle', 'Hike', 'Sunbathe']),
    q('Weather & Seasons', 'Name a month with 31 days', ['January', 'March', 'May', 'July', 'August', 'October', 'December', 'Oct']),
    q('Weather & Seasons', 'Name something powered by wind', ['Windmill', 'Sailboat', 'Kite', 'Turbine', 'Wind chime', 'Paraglider', 'Pinwheel', 'Weathervane']),
    q('Weather & Seasons', 'Name something that freezes in winter', ['Lake', 'Puddle', 'Pipes', 'Windshield', 'Pond', 'Snow', 'Sidewalk', 'Fountain']),
  ];

  const CATEGORIES = Array.from(new Set(QUESTIONS.map((item) => item.category)));

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { QUESTIONS, CATEGORIES };
  } else {
    global.TOP_ANSWERS_BANK = { QUESTIONS, CATEGORIES };
  }
})(typeof window !== 'undefined' ? window : globalThis);
