# 09 - Development Blueprint

## Scheduled listing expiration

Run `python manage.py expire_listings` at least once per minute in production to transition due published or paused listings to `EXPIRED` and release units that remain `LISTED`. For example, configure the Linux VPS cron service with a line like this, replacing the paths with the deployment's actual paths:

```cron
* * * * * cd /path/to/omniproperties/backend && /path/to/venv/bin/python manage.py expire_listings >> /path/to/logs/listing-expiry.log 2>&1
```

Public listing endpoints and application submission also check the expiration timestamp directly, so an expired listing is unavailable even if a scheduled run is delayed.
