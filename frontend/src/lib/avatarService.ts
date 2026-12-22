import { useEffect, useState } from 'react';
import { uploadApi } from './api';


export const AVATAR_UPDATED_EVENT = 'qldt_avatar_updated';

export function useUploadedAvatar(url?: string) {
  const [preview, setPreview] = useState<string>();
  useEffect(() => {
    setPreview(undefined);
    if (!url) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    uploadApi.read(url, controller.signal).then(({ data }) => {
      if (!controller.signal.aborted && /^image\/(png|jpeg)$/.test(data.type)) {
        objectUrl = URL.createObjectURL(data);
        setPreview(objectUrl);
      }
    }).catch(() => {});
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);
  return preview;
}
