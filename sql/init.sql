CREATE SCHEMA repo_docs_hub;


SET search_path TO repo_docs_hub, public;

select github_installation_id, account_login
from repo_docs_hub.github_installations;