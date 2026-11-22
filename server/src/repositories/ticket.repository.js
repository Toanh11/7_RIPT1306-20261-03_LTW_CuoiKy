import Ticket from "../models/ticket.model.js";

const createMany = async (docs, session) => Ticket.insertMany(docs, { session });

export default { createMany };