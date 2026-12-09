import path from "path";
import { Config } from "@remotion/cli/config";

Config.setOverwriteOutput(true);

// Lets compositions import the app's own artwork (e.g. "@/components/PatchArt")
// so the video draws the real patches rather than screenshots of them. React is
// pinned to this package's copy so app files and the video share one React.
Config.overrideWebpackConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    alias: {
      ...(config.resolve?.alias ?? {}),
      "@": path.resolve(process.cwd(), ".."),
      react: path.resolve(process.cwd(), "node_modules/react"),
      "react-dom": path.resolve(process.cwd(), "node_modules/react-dom"),
    },
  },
}));
