"use client";

import { useEffect } from "react";

type MerchantWidgetWindow = Window & {
  merchantwidget?: {
    start: (options: {
      merchant_id: number;
      position: string;
      region: string;
    }) => void;
  };
};

export default function GoogleMerchantBadge() {
  useEffect(() => {
    const googleWindow = window as MerchantWidgetWindow;

    const startWidget = () => {
      googleWindow.merchantwidget?.start({
        merchant_id: 5922124875,
        position: "RIGHT_BOTTOM",
        region: "BR",
      });
    };

    if (googleWindow.merchantwidget) {
      startWidget();
      return;
    }

    let script = document.getElementById(
      "merchantWidgetScript"
    ) as HTMLScriptElement | null;

    const handleLoad = () => startWidget();

    if (!script) {
      script = document.createElement("script");
      script.id = "merchantWidgetScript";
      script.src =
        "https://www.gstatic.com/shopping/merchant/merchantwidget.js";
      script.defer = true;
      script.addEventListener("load", handleLoad);
      document.head.appendChild(script);
    } else {
      script.addEventListener("load", handleLoad);
    }

    return () => {
      script?.removeEventListener("load", handleLoad);
    };
  }, []);

  return null;
}

