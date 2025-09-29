const Joi = require('joi');

const createContestSchema = Joi.object({
  name: Joi.string().min(3).max(100).required(),
  problemIds: Joi.array().items(Joi.string()).min(1).required(),
  duration: Joi.number().integer().min(1).required(),
});

module.exports = {
  createContestSchema,
};