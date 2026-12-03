<?php
// Copy to config.php on the hosting and fill in. config.php is git-ignored: it holds your email address.
return [
    // Where form messages are sent.
    'mail_to' => 'info@reishiclub.eu',
    // Sender address: must be an address of this domain, or the mail is likely to land in spam.
    'mail_from' => 'info@reishiclub.eu',
    // Pages allowed to post to this form.
    'allowed_origins' => ['https://reishiclub.eu', 'https://www.reishiclub.eu'],
    // Folder for the CSV of entries: outside the public web folder.
    'data_dir' => dirname(__DIR__) . '/private',
];
