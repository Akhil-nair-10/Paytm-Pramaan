import { ZodError } from "zod";

const formatFieldLabel = (pathSegments) => {
  const fieldKey = pathSegments[pathSegments.length - 1];

  if (!fieldKey) {
    return "Input";
  }

  const spaced = fieldKey.replace(/([A-Z])/g, " $1").toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

const formatZodIssue = (issue) => {
  const field = issue.path.join(".") || "input";
  const label = formatFieldLabel(issue.path);

  const friendlyMessage = issue.message.startsWith("String ")
    ? issue.message.replace(/^String\b/, label)
    : issue.path.length
      ? `${label}: ${issue.message}`
      : issue.message;

  return {
    field,
    message: friendlyMessage,
  };
};

export const notFound = (req, res) => {
  return res.status(404).json({
    success: false,
    message: "Route not found",
  });
};

export const errorHandler = (err, req, res, next) => {
  if (err instanceof ZodError) {
    const errors = err.issues.map(formatZodIssue);
    const message = errors[0]?.message || "Invalid input provided";

    return res.status(400).json({
      success: false,
      message,
      errors,
    });
  }

  console.error(err.message);

  const statusCode = err.status || 500;
  const message = err.status ? err.message : "Something went wrong";

  return res.status(statusCode).json({
    success: false,
    message,
  });
};
