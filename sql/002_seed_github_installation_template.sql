-- Replace the sample values before running this file.
-- github_installation_id should be the installation id from your GitHub App.

SET search_path TO repo_docs_hub, public;

INSERT INTO repo_docs_hub.github_installations (github_installation_id,
                                                account_login,
                                                account_type,
                                                permissions_json)
VALUES (3438198,
        'TinyCircl',
        'Organization',
        '{
          "contents": "read",
          "metadata": "read"
        }'::jsonb)
ON CONFLICT (github_installation_id)
    DO UPDATE SET account_login = EXCLUDED.account_login,
                  account_type = EXCLUDED.account_type,
                  permissions_json = EXCLUDED.permissions_json,
                  updated_at = NOW();
