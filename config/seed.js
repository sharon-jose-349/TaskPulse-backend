const User = require('../models/User');
const Task = require('../models/Task');

const seedDatabase = async () => {
  try {
    // Check and create Standard Demo User
    let stdUser = await User.findOne({ email: 'john.user@example.com' });
    if (!stdUser) {
      stdUser = await User.create({
        name: 'John User',
        email: 'john.user@example.com',
        password: 'password123',
        role: 'user'
      });
      console.log('[Seeder] Created demo user: john.user@example.com / password123');
    }

    // Check and create Admin Demo User
    let adminUser = await User.findOne({ email: 'admin.boss@example.com' });
    if (!adminUser) {
      adminUser = await User.create({
        name: 'Admin Boss',
        email: 'admin.boss@example.com',
        password: 'adminpassword123',
        role: 'admin'
      });
      console.log('[Seeder] Created demo admin: admin.boss@example.com / adminpassword123');
    }

    // Check and create sample tasks if none exist for demo users
    const taskCount = await Task.countDocuments({ user: { $in: [stdUser._id, adminUser._id] } });
    if (taskCount === 0) {
      await Task.create([
        {
          title: 'Implement JWT Auth Middleware',
          description: 'Extract Bearer tokens from authorization headers and verify JSON Web Tokens.',
          status: 'completed',
          priority: 'high',
          dueDate: new Date(Date.now() + 86400000 * 3),
          user: stdUser._id
        },
        {
          title: 'Build Glassmorphism Task Dashboard',
          description: 'Design responsive UI cards, metric widgets, and modern dark mode styling.',
          status: 'in-progress',
          priority: 'medium',
          dueDate: new Date(Date.now() + 86400000 * 5),
          user: stdUser._id
        },
        {
          title: 'Configure Role-Based Access Control (RBAC)',
          description: 'Ensure normal users only see their own tasks while admins have full master control.',
          status: 'completed',
          priority: 'high',
          dueDate: new Date(Date.now() + 86400000 * 2),
          user: adminUser._id
        },
        {
          title: 'Setup Deployment Configurations',
          description: 'Add render.yaml for backend web service and netlify.toml for frontend SPA redirects.',
          status: 'pending',
          priority: 'low',
          dueDate: new Date(Date.now() + 86400000 * 7),
          user: adminUser._id,
          assignedBy: adminUser._id
        }
      ]);
      console.log('[Seeder] Created initial sample tasks for demo accounts.');
    }
  } catch (error) {
    console.error(`[Seeder Error] ${error.message}`);
  }
};

module.exports = seedDatabase;
