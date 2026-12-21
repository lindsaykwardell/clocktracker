<script setup lang="ts">
import { Menu, MenuButton, MenuItems } from "@headlessui/vue";
import Button from "./Button.vue";
defineProps<{ label: string; count: number }>();
</script>
<template>
  <div class="relative w-full md:w-auto">
    <Menu>
      <div class="flex justify-center">
        <MenuButton as="template">
          <Button
            icon="filter"
            :count="count || ''"
            countLabel="Active filters"
          >
            {{ label }}
          </Button>
        </MenuButton>
      </div>
      <transition
        enter-active-class="transition duration-100 ease-out"
        enter-from-class="transform scale-95 opacity-0"
        enter-to-class="transform scale-100 opacity-100"
        leave-active-class="transition duration-75 ease-out"
        leave-from-class="transform scale-100 opacity-100"
        leave-to-class="transform scale-95 opacity-0"
      >
        <MenuItems
          class="absolute top-[100%] left-0 md:right-0 md:left-auto lg:right-auto lg:left-0 z-20 bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 p-2 rounded shadow-md whitespace-nowrap flex flex-col gap-2 items-start w-full md:w-[355px]"
        >
          <slot />
        </MenuItems>
      </transition>
    </Menu>
  </div>
</template>
