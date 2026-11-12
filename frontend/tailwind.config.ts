//import type { Config } from "tailwindcss";

//const config: Config = {
  //content: [
 //   "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
  //  "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
//    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
//  ],
//  theme: {
    //extend: {
   //   backgroundImage: {
 //       "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
//        "gradient-conic":
 //         "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
 //     },
//    },
//  },
//  plugins: [],
//};
//export default config;


import type { Config } from "tailwindcss";

const config: Config = {
  // Говорим Tailwind включать темную тему, когда Mantine ставит свой атрибут
  darkMode: ['class', '[data-mantine-color-scheme="dark"]'],
  
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        montserrat: ['var(--font-montserrat)', 'Arial', 'sans-serif'],
        poppins: ['var(--font-poppins)', 'Arial', 'sans-serif'],
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [],
};
export default config;