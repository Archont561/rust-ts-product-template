<script lang="ts">
interface Props {
  /** Headline rendered above the message. */
  title?: string;
  /** Body copy; a placeholder is shown when it is empty. */
  message?: string;
  /** Tint applied to the message text. */
  tone?: "neutral" | "error";
}

let { title = "Product UI", message = "", tone = "neutral" }: Props = $props();
</script>

<article class="max-w-xl rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
  <h2 class="text-xl font-bold">{title}</h2>
  <p class="mt-2 text-lg" class:text-amber-700={tone === "error"}>
    {message.length > 0 ? message : "Nothing to report yet."}
  </p>
</article>
