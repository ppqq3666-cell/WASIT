import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchListingDetail, fetchMarket } from "./market.server";

export const getMarket = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z.object({ q: z.string().max(100).optional(), cat: z.uuid().optional() }).parse(d),
  )
  .handler(async ({ data }) => fetchMarket(data));

export const getListingDetail = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.uuid() }).parse(d))
  .handler(async ({ data }) => fetchListingDetail(data.id));
