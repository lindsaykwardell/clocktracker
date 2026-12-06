import { PrivacySetting } from "~/server/generated/prisma/client";
import type { SupabaseUser as User } from "~/server/utils/supabaseUser";
import { nanoid } from "nanoid";
import { prisma } from "~/server/utils/prisma";

export default defineEventHandler(async (handler) => {
  const me: User | null = handler.context.user;

  if (!me) {
    throw createError({
      status: 401,
      statusMessage: "Unauthorized",
    });
  }

  // The review is open in December and January; in January it covers last year.
  const now = new Date();
  const year =
    now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const yearInReview = await prisma.yearInReview.findFirst({
    where: {
      user_id: me.id,
      year,
    },
  });

  if (!yearInReview) {
    const newYearInReview = await prisma.yearInReview.create({
      data: {
        id: nanoid(8),
        user_id: me.id,
        year,
      },
    });

    return { id: newYearInReview.id, year };
  }

  return { id: yearInReview.id, year };
});
