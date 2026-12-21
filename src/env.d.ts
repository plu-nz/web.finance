interface ImportMetaEnv {
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_GOOGLE_API_KEY?: string;
  readonly VITE_GOOGLE_APP_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface GoogleTokenResponse {
  access_token: string;
  expires_in: number;
  error?: string;
}

interface GoogleTokenError {
  type: 'popup_closed' | 'popup_failed_to_open' | 'unknown' | string;
  message?: string;
}

interface GoogleTokenClient {
  requestAccessToken(options?: { prompt?: string }): void;
}

interface Window {
  google?: {
    accounts: {
      oauth2: {
        initTokenClient(options: {
          client_id: string;
          scope: string;
          callback: (response: GoogleTokenResponse) => void;
          error_callback?: (error: GoogleTokenError) => void;
        }): GoogleTokenClient;
        revoke(token: string, callback?: () => void): void;
      };
    };
    // Defined by gapi.load('picker'); gapi.picker only exposes an internal loader.
    picker?: {
      Action: { PICKED: string; CANCEL: string };
      ViewId: { SPREADSHEETS: string };
      DocsView: new (viewId?: string) => { setMimeTypes(mimeTypes: string): unknown };
      PickerBuilder: new () => {
        addView(view: unknown): GooglePickerBuilder;
      };
    };
  };
  gapi?: {
    load(api: string, callback: () => void): void;
  };
}

interface GooglePickerBuilder {
  setOAuthToken(token: string): GooglePickerBuilder;
  setDeveloperKey(key: string): GooglePickerBuilder;
  setAppId(id: string): GooglePickerBuilder;
  setOrigin(origin: string): GooglePickerBuilder;
  setCallback(callback: (data: { action: string; docs?: Array<{ id: string; name?: string }> }) => void): GooglePickerBuilder;
  build(): { setVisible(visible: boolean): void };
}
