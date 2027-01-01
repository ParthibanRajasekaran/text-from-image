# Design

The root action executes the same dependency-free annotation script as the nested action, using a path relative to the action installation. Node must already be installed by the caller. Artifact upload is opt-in and uses the same full commit of upload-artifact pinned in repository CI. The action reports failure records; it is not a test runner or quality gate. The caller must run the test step normally and use always() so a failed test step is not swallowed.

Report data can contain screenshots and OCR text; use synthetic or redacted fixture data, and review visibility before uploading. No credentials are needed by the action. Actual marketplace publication requires maintainer release and any applicable agreement.
