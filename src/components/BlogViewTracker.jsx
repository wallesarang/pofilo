"use client";
import { useEffect } from "react";

export default function BlogViewTracker({ blogId }) {
  useEffect(() => {
    if (!blogId) return;
    // Pass window.location.search so UTM params (utm_source=email etc.) are captured
    const sendView = (modelName = '', gpuName = '') => {
      fetch(`/api/blogs/${blogId}/view`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          search: window.location.search,
          deviceModel: modelName,
          gpu: gpuName
        }),
      }).catch(() => {});
    };

    const getGPU = () => {
      try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        if (!gl) return '';
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
      } catch {
        return '';
      }
    };

    const gpu = getGPU();

    if (typeof navigator !== 'undefined' && navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
      navigator.userAgentData.getHighEntropyValues(['model'])
        .then((uaData) => {
          sendView(uaData.model || '', gpu);
        })
        .catch(() => {
          sendView('', gpu);
        });
    } else {
      sendView('', gpu);
    }
  }, [blogId]);

  return null;
}
