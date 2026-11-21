class BookingServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "BookingServiceError";
    this.status = status;
  }
}

export default BookingServiceError;
