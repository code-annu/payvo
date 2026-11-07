import z from "zod";

export const UUID_SCHEMA = z.uuid("Must be a valid UUID").trim();
