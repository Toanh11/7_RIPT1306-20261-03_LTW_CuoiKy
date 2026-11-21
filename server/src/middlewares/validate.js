import Joi from "joi";

const messages = {
  "any.required": "{{#label}} là bắt buộc",
  "any.only": "{{#label}} không nằm trong giá trị cho phép",
  "string.base": "{{#label}} phải là chuỗi",
  "string.empty": "{{#label}} không được để trống",
  "string.min": "{{#label}} tối thiểu {{#limit}} ký tự",
  "string.max": "{{#label}} tối đa {{#limit}} ký tự",
  "string.email": "{{#label}} không đúng định dạng email",
  "string.hex": "{{#label}} không hợp lệ",
  "string.length": "{{#label}} không hợp lệ",
  "number.base": "{{#label}} phải là số",
  "number.integer": "{{#label}} phải là số nguyên",
  "number.min": "{{#label}} phải từ {{#limit}} trở lên",
  "number.max": "{{#label}} không được vượt quá {{#limit}}",
  "date.base": "{{#label}} không phải ngày hợp lệ",
  "object.unknown": "{{#label}} không được phép",
};

const options = {
  abortEarly: false,
  stripUnknown: true,
  convert: true,
  messages,
  errors: { wrap: { label: false } }, 
};

export const validate = (schema, source = "body") => {
  if (typeof schema?.validate !== "function") {
    throw new TypeError("validate(schema): cần truyền một Joi schema");
  }

  return (req, res, next) => {
    const { error, value } = schema.validate(req[source] ?? {}, options);

    if (error) {
      return res.status(400).json({
        message: "Dữ liệu không hợp lệ",
        errors: error.details.map((d) => ({ field: d.path.join("."), message: d.message })),
      });
    }

    req.validated = { ...req.validated, [source]: value };
    if (source === "body") req.body = value;
    next();
  };
};

export { Joi };