<template>
  <div class="flex h-screen w-screen justify-center items-center">
    <Loading />
  </div>
</template>

<script setup lang="ts">
const user = useMe();
const router = useRouter();

onMounted(async () => {
  if (user.value.status === Status.SUCCESS) {
    const review = await $fetch("/api/year_in_review");

    if (review) {
      router.push(`/year-in-review/${review.year}/${review.id}`);
    } else {
      router.push("/404");
    }
  }
});
</script>
