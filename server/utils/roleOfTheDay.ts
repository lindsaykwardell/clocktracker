import dayjs from "dayjs";
import { prisma } from "./prisma";

// The role only changes once a day, so look it up once a day.
let cache: { day: string; role: Awaited<ReturnType<typeof findRoleOfTheDay>> } | null =
  null;

export async function roleOfTheDay() {
  const day = dayjs().format("YYYY-MM-DD");
  if (cache?.day === day) return cache.role;

  const role = await findRoleOfTheDay();
  cache = { day, role };
  return role;
}

async function findRoleOfTheDay() {
  const roleCount = await prisma.role.count({
    where: {
      custom_role: false,
      type: {
        not: "FABLED",
      },
    },
  });

  const day = new Date().getDate();

  const roleIndex =
    dayjs()
      .startOf("day")
      .add((day % 7) * (day / 30), "seconds")
      .add(day, "minutes")
      .unix() % roleCount;

  const role = await prisma.role.findFirst({
    where: {
      custom_role: false,
    },
    skip: roleIndex,
  });

  return role;
}
