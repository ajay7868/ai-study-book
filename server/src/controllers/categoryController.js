const Category = require('../models/Category');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get all active categories
// @route   GET /api/categories
const getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ name: 1 });

  // Get book count per category
  const categoriesWithCount = await Promise.all(
    categories.map(async (cat) => {
      const bookCount = await Book.countDocuments({
        category: cat._id,
        isPublished: true,
      });
      return { ...cat.toObject(), bookCount };
    })
  );

  res.status(200).json(new ApiResponse(200, { categories: categoriesWithCount }));
});

// @desc    Get category by ID
// @route   GET /api/categories/:id
const getCategoryById = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const bookCount = await Book.countDocuments({
    category: category._id,
    isPublished: true,
  });

  res.status(200).json(
    new ApiResponse(200, { category: { ...category.toObject(), bookCount } })
  );
});

// @desc    Create category
// @route   POST /api/categories
const createCategory = asyncHandler(async (req, res) => {
  const { name, description } = req.body;

  if (!name) {
    throw new ApiError(400, 'Category name is required');
  }

  const category = await Category.create({ name, description });

  res.status(201).json(new ApiResponse(201, { category }, 'Category created'));
});

// @desc    Update category
// @route   PUT /api/categories/:id
const updateCategory = asyncHandler(async (req, res) => {
  const { name, description, isActive } = req.body;

  const category = await Category.findByIdAndUpdate(
    req.params.id,
    { name, description, isActive },
    { returnDocument: 'after', runValidators: true }
  );

  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  res.status(200).json(new ApiResponse(200, { category }, 'Category updated'));
});

// @desc    Delete category
// @route   DELETE /api/categories/:id
const deleteCategory = asyncHandler(async (req, res) => {
  const bookCount = await Book.countDocuments({ category: req.params.id });

  if (bookCount > 0) {
    throw new ApiError(
      400,
      `Cannot delete category. ${bookCount} book(s) are using this category.`
    );
  }

  const category = await Category.findByIdAndDelete(req.params.id);

  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  res.status(200).json(new ApiResponse(200, null, 'Category deleted'));
});

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
