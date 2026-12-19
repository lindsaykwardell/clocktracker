<script setup lang="ts" generic="Sort extends string, Order extends string">
import Input from "./Input.vue";
const sortBy = defineModel<Sort>("sortBy", { required: true });
const orderBy = defineModel<Order>("orderBy", { required: true });
</script>
<template>
  <div class="sort-select">
    <Input
      mode="select"
      aria-label="Sort by"
      v-model="sortBy"
      class="w-full md:w-auto rounded text-lg bg-stone-200 dark:bg-stone-600 border-0"
    >
      <option value="date">Sort by Date</option>
      <option value="character">Sort by Character</option>
      <option value="alignment">Sort by Alignment</option>
      <option value="script">Sort by Script</option>
      <option value="location">Sort by Location</option>
      <option value="community_name">Sort by Community</option>
      <option value="players">Sort by Players</option>
      <option value="favorite">Sort by Favorite</option>
    </Input>
  </div>
  <div class="sort-select">
    <Input
      mode="select"
      aria-label="Order by"
      v-model="orderBy"
      class="w-full md:w-auto rounded p-1 text-lg bg-stone-200 dark:bg-stone-600 border-0"
    >
      <option value="asc">Ascending</option>
      <option value="desc">Descending</option>
    </Input>
  </div>
</template>

<style scoped>
.sort-select {
  position: relative;
}

.sort-select select {
  appearance: none;
  width: 100%;
  padding-inline-end: 2rem;
}

.sort-select::after {
  content: "";
  position: absolute;
  inset-inline-end: 0.75rem;
  top: 50%;
  width: 0.45rem;
  height: 0.45rem;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: translateY(-70%) rotate(45deg);
  pointer-events: none;
}
</style>
