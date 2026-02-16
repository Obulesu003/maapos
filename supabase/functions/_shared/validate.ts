/**
 * Lightweight request body validation for Supabase Edge Functions.
 * Uses a simple schema definition pattern — no heavy dependencies needed in Deno.
 *
 * Schema format:
 * {
 *   fieldName: { type: "string", required: true, minLength: 1, maxLength: 100 },
 *   fieldName: { type: "number", required: true, min: 0, max: 999 },
 *   fieldName: { type: "boolean" },
 *   fieldName: { type: "uuid", required: true },
 *   fieldName: { type: "string", enum: ["a", "b", "c"] },
 * }
 */

export interface FieldSchema {
  type?: "string" | "number" | "boolean" | "uuid" | "array" | "object";
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  enum?: string[];
  isArray?: boolean;
  minItems?: number;
}

export interface ValidationSchema {
  [field: string]: FieldSchema;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string[]>;
  data: Record<string, unknown>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateField(
  key: string,
  value: unknown,
  rules: FieldSchema,
): string[] {
  const errors: string[] = [];

  // Required check
  if (rules.required && (value === undefined || value === null || value === "")) {
    errors.push(`${key} is required`);
    return errors;
  }

  // Skip further checks if not provided and not required
  if (value === undefined || value === null) {
    return errors;
  }

  // Type checks
  if (rules.type === "uuid") {
    if (typeof value !== "string" || !UUID_REGEX.test(value)) {
      errors.push(`${key} must be a valid UUID`);
    }
  } else if (rules.type === "array" || rules.isArray) {
    if (!Array.isArray(value)) {
      errors.push(`${key} must be an array`);
    } else if (rules.minItems && value.length < rules.minItems) {
      errors.push(`${key} must have at least ${rules.minItems} item(s)`);
    }
  } else if (rules.type === "object") {
    if (typeof value !== "object" || Array.isArray(value)) {
      errors.push(`${key} must be an object`);
    }
  } else if (rules.type && typeof value !== rules.type) {
    errors.push(`${key} must be of type ${rules.type}`);
  }

  // String constraints
  if (typeof value === "string") {
    if (rules.minLength && value.length < rules.minLength) {
      errors.push(`${key} must be at least ${rules.minLength} characters`);
    }
    if (rules.maxLength && value.length > rules.maxLength) {
      errors.push(`${key} must be at most ${rules.maxLength} characters`);
    }
    if (rules.enum && !rules.enum.includes(value)) {
      errors.push(`${key} must be one of: ${rules.enum.join(", ")}`);
    }
  }

  // Number constraints
  if (typeof value === "number") {
    if (rules.min !== undefined && value < rules.min) {
      errors.push(`${key} must be at least ${rules.min}`);
    }
    if (rules.max !== undefined && value > rules.max) {
      errors.push(`${key} must be at most ${rules.max}`);
    }
  }

  return errors;
}

/**
 * Parse and validate the request body against a schema.
 * Returns field-level errors map on failure.
 */
export async function validateBody(
  req: Request,
  schema: ValidationSchema,
): Promise<ValidationResult> {
  let body: Record<string, unknown>;

  try {
    body = await req.json();
  } catch {
    return {
      valid: false,
      errors: { _body: ["Request body must be valid JSON"] },
      data: {},
    };
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return {
      valid: false,
      errors: { _body: ["Request body must be a JSON object"] },
      data: {},
    };
  }

  const allErrors: Record<string, string[]> = {};

  for (const [field, rules] of Object.entries(schema)) {
    const fieldErrors = validateField(field, body[field], rules);
    if (fieldErrors.length > 0) {
      allErrors[field] = fieldErrors;
    }
  }

  const hasErrors = Object.keys(allErrors).length > 0;

  // Only return fields declared in the schema to prevent extra field injection
  const filteredData: Record<string, unknown> = {};
  if (!hasErrors) {
    for (const field of Object.keys(schema)) {
      if (body[field] !== undefined) {
        filteredData[field] = body[field];
      }
    }
  }

  return {
    valid: !hasErrors,
    errors: allErrors,
    data: filteredData,
  };
}
