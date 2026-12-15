/** @type {import('tailwindcss').Config} */

// Màu được ánh xạ sang biến CSS (src/app/theme.css) để chế độ Sáng/Tối đổi toàn bộ giao diện
// mà không cần thêm tiền tố dark: vào từng class.
const FAMILIES = ["slate", "amber", "emerald", "rose", "sky", "indigo", "purple", "blue", "red"];
const SHADES = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"];
const themed = Object.fromEntries(
  FAMILIES.map((family) => [
    family,
    Object.fromEntries(SHADES.map((shade) => [shade, `rgb(var(--c-${family}-${shade}) / <alpha-value>)`])),
  ])
);

module.exports = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        white: "rgb(var(--c-white) / <alpha-value>)",
        black: "rgb(var(--c-black) / <alpha-value>)",
        ...themed,
      },
      fontFamily: {
        sans: ["var(--font-be-vietnam)", "var(--font-noto-jp)", "system-ui", "-apple-system", "sans-serif"],
      },
      keyframes: {
        "fade-in": { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "none" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
      },
      animation: {
        "fade-in": "fade-in 0.18s ease-out",
      },
    },
  },
  plugins: [],
};
