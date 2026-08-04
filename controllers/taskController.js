const Task = require('../models/Task');
const User = require('../models/User');

// @desc    Get tasks (RBAC logic: Admin sees ALL tasks, User sees ONLY their own tasks)
// @route   GET /api/tasks
// @access  Private
const getTasks = async (req, res) => {
  try {
    const { status, priority, search, assignedTo } = req.query;

    // Base query filter
    let query = {};

    // ROLE-BASED ACCESS CONTROL FILTER
    if (req.user.role === 'admin') {
      // Admin can filter by specific user if provided, otherwise sees all
      if (assignedTo) {
        query.user = assignedTo;
      }
    } else {
      // Normal user is strictly scoped to their own tasks
      query.user = req.user.id;
    }

    // Additional query filters
    if (status && status !== 'all') {
      query.status = status;
    }

    if (priority && priority !== 'all') {
      query.priority = priority;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const tasks = await Task.find(query)
      .populate('user', 'name email role')
      .populate('assignedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: tasks.length,
      userRole: req.user.role,
      tasks
    });
  } catch (error) {
    console.error(`[Get Tasks Error] ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Server Error retrieving tasks'
    });
  }
};

// @desc    Get single task
// @route   GET /api/tasks/:id
// @access  Private
const getTaskById = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('user', 'name email')
      .populate('assignedBy', 'name email');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    // RBAC Check: Ensure user owns task OR user is admin
    if (req.user.role !== 'admin' && task.user._id.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You do not have permission to view this task'
      });
    }

    res.json({
      success: true,
      task
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error fetching task'
    });
  }
};

// @desc    Create a task
// @route   POST /api/tasks
// @access  Private
const createTask = async (req, res) => {
  try {
    const { title, description, status, priority, dueDate, assignedUserId } = req.body;

    if (!title || !description) {
      return res.status(400).json({
        success: false,
        message: 'Please provide task title and description'
      });
    }

    // Determine task assignment
    let targetUserId = req.user.id;
    let assignedBy = null;

    // If Admin creates task and selects a specific target user
    if (req.user.role === 'admin' && assignedUserId) {
      targetUserId = assignedUserId;
      assignedBy = req.user.id;
    }

    const task = await Task.create({
      title,
      description,
      status: status || 'pending',
      priority: priority || 'medium',
      dueDate: dueDate || null,
      user: targetUserId,
      assignedBy: assignedBy
    });

    const populatedTask = await Task.findById(task._id)
      .populate('user', 'name email role')
      .populate('assignedBy', 'name email');

    res.status(201).json({
      success: true,
      task: populatedTask
    });
  } catch (error) {
    console.error(`[Create Task Error] ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Server Error creating task'
    });
  }
};

// @desc    Update a task
// @route   PUT /api/tasks/:id
// @access  Private
const updateTask = async (req, res) => {
  try {
    let task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    // RBAC Check: Ensure user owns task OR user is admin
    if (req.user.role !== 'admin' && task.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You cannot update tasks owned by other users'
      });
    }

    const { title, description, status, priority, dueDate, assignedUserId } = req.body;

    const updateFields = {};
    if (title !== undefined) updateFields.title = title;
    if (description !== undefined) updateFields.description = description;
    if (status !== undefined) updateFields.status = status;
    if (priority !== undefined) updateFields.priority = priority;
    if (dueDate !== undefined) updateFields.dueDate = dueDate;

    // Only admin can reassign tasks to another user
    if (req.user.role === 'admin' && assignedUserId) {
      updateFields.user = assignedUserId;
    }

    task = await Task.findByIdAndUpdate(req.params.id, updateFields, {
      new: true,
      runValidators: true
    })
      .populate('user', 'name email role')
      .populate('assignedBy', 'name email');

    res.json({
      success: true,
      task
    });
  } catch (error) {
    console.error(`[Update Task Error] ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Server Error updating task'
    });
  }
};

// @desc    Delete a task
// @route   DELETE /api/tasks/:id
// @access  Private
const deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    // RBAC Check: Ensure user owns task OR user is admin
    if (req.user.role !== 'admin' && task.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You cannot delete tasks owned by other users'
      });
    }

    await task.deleteOne();

    res.json({
      success: true,
      message: 'Task deleted successfully',
      id: req.params.id
    });
  } catch (error) {
    console.error(`[Delete Task Error] ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Server Error deleting task'
    });
  }
};

// @desc    Get dashboard metrics & summary
// @route   GET /api/tasks/stats
// @access  Private
const getTaskStats = async (req, res) => {
  try {
    let matchQuery = {};
    if (req.user.role !== 'admin') {
      matchQuery.user = req.user.id;
    }

    const tasks = await Task.find(matchQuery);

    const stats = {
      total: tasks.length,
      pending: tasks.filter(t => t.status === 'pending').length,
      inProgress: tasks.filter(t => t.status === 'in-progress').length,
      completed: tasks.filter(t => t.status === 'completed').length,
      highPriority: tasks.filter(t => t.priority === 'high').length
    };

    res.json({
      success: true,
      stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error retrieving statistics'
    });
  }
};

module.exports = {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  getTaskStats
};
