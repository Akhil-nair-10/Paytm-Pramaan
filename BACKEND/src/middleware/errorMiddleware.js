export const notFound = (req, res) => {
  return res.status(404).json({
    success: false,
    message: "Route not found",
  });
};

export const errorHandler = (err, req, res, next) => {
  console.error(err.message);

  const statusCode = err.status || 500;
  const message = err.status ? err.message : "Something went wrong";

  return res.status(statusCode).json({
    success: false,
    message,
  });
};
