# Pin-tweet

A Telegram bot that saves the links you send it to your [Pinboard account](https://pinboard.in/), using each page's own title. If a page has no title, your message is used instead.

### Uses

    Nodejs v16.13.1

### Installation

   1. Create a Telegram bot with [@BotFather](https://t.me/BotFather) and copy its token. Get your [Pinboard API token](https://pinboard.in/settings/password).
   
   2. Create a `.env` file by referencing `.env.sample` file and paste in your keys.
   
   3. Install all the dependencies
   
   
    npm i
    
### Development

Create a new `rules.json` based on `rules.sample.json`. 

    cp rules.sample.json rules.json
    
Add rules based on your needs. Once that is done, you can start the app.


To develop the app locally,

    npm run dev  
    
To run the app as application without wanting to reload any dev changes,

    npm run start    

### Deployment

If you want to deploy using [`pm2`](https://pm2.keymetrics.io/),

    npm run deploy

If you want to deploy using any other node process managers, please modify the `deploy` script.

#### Certificate errors

If requests fail with `unable to get local issuer certificate`, Node doesn't trust the certificate it was sent. Node uses its own built-in list of CA certificates, so update Node first. If that doesn't help, for example behind a company proxy, point Node at the missing CA certificate when you start the app:

    NODE_EXTRA_CA_CERTS=/path/to/ca.pem npm run deploy

Node reads this setting at startup, so it has no effect in `.env`. Don't turn certificate checks off with `NODE_TLS_REJECT_UNAUTHORIZED`.

## Others

You can check `docs/` for the exploring the pinboard API (for bookmarking + unbookmarking) and sample json response from services that this app uses.


### License

MIT
