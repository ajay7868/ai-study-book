const { connectForScript, disconnectScript } = require('./scriptMongo');
const Badge = require('../models/Badge');

const badges = [
  { name: 'First Book', description: 'Complete your first book', icon: '1F4D6', criteriaType: 'books_completed', criteriaThreshold: 1, sortOrder: 1 },
  { name: 'Bookworm', description: 'Complete 5 books', icon: '1F41B', criteriaType: 'books_completed', criteriaThreshold: 5, sortOrder: 2 },
  { name: 'Scholar', description: 'Complete 10 books', icon: '1F393', criteriaType: 'books_completed', criteriaThreshold: 10, sortOrder: 3 },
  { name: 'Library Master', description: 'Complete 25 books', icon: '1F3DB', criteriaType: 'books_completed', criteriaThreshold: 25, sortOrder: 4 },
  { name: '3-Day Streak', description: 'Read for 3 consecutive days', icon: '1F525', criteriaType: 'reading_streak', criteriaThreshold: 3, sortOrder: 5 },
  { name: '7-Day Streak', description: 'Read for 7 consecutive days', icon: '2B50', criteriaType: 'reading_streak', criteriaThreshold: 7, sortOrder: 6 },
  { name: '30-Day Streak', description: 'Read for 30 consecutive days', icon: '1F3C6', criteriaType: 'reading_streak', criteriaThreshold: 30, sortOrder: 7 },
  { name: 'Night Owl', description: 'Read for 10 hours total', icon: '1F989', criteriaType: 'reading_hours', criteriaThreshold: 10, sortOrder: 8 },
  { name: 'Reviewer', description: 'Write 3 reviews', icon: '270D', criteriaType: 'reviews_written', criteriaThreshold: 3, sortOrder: 9 },
  { name: 'Critic', description: 'Write 10 reviews', icon: '1F4DD', criteriaType: 'reviews_written', criteriaThreshold: 10, sortOrder: 10 },
];

const seedBadges = async () => {
  try {
    await connectForScript();

    for (const badge of badges) {
      await Badge.findOneAndUpdate(
        { name: badge.name },
        badge,
        { upsert: true }
      );
      console.log('Seeded:', badge.name);
    }

    console.log('Done - all badges seeded');
    await disconnectScript();
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    try {
      await disconnectScript();
    } catch (_) {
      /* ignore */
    }
    process.exit(1);
  }
};

seedBadges();
