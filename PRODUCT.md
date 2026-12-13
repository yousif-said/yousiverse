# Yousiverse product

Yousiverse catalogs movies, TV shows, video games, and books in one place. It takes the best features of similar apps, improves them, and adds new ones. It should feel fast, clean, and modern everywhere. US market first.

## In the app

### Foundation

- **App shell:** a sidebar with every section (the person's own lists and clubs a click away under Lists and Clubs), which becomes a tab bar on a phone. Night and day looks, night by default, chosen from the person's menu. Keyboard navigable. Every medium keeps its own shape wherever it is shown: a movie is a poster, a show a wide screen with its name on it, a game a case, a book a book.
- **Search palette:** Search in the sidebar (or ⌘K) opens a palette over any page. Empty, it offers what the person has in progress and their lists and clubs; typing finds titles, creators, users, lists, clubs, and Youniverses, each source's titles appearing as soon as it answers. No row is chosen until an arrow key or the pointer chooses one, so Enter takes the text to the full search page; a row under the box leads to every matching title, creator, or user. On a phone the list stays above the keyboard.
- **Front door:** someone who is not signed in sees what the app is, over a wall of artwork, with sign-in on the page. The wall is the same 36 well-known titles for everybody, nine of each medium. There is no way further in without an account.
- **Getting around:** a sidebar lists every place in the app, with a person's own lists and clubs in a dropdown under Lists and Clubs, closed until opened. Below a wide screen it becomes a drawer opened from a menu button in a bar along the top, beside search, so a phone reaches exactly the same places. Settings, opened from the person's menu, is split into pages (profile, privacy, subscriptions, appearance, emails, blocked people, your data, sign-in). Old `/account` addresses still lead to the matching Settings page.
- **Look:** a four-armed logo that turns, one arm for each kind of title, each carrying that medium's icon as the app draws it (a frame of film, a D-pad, an open book) or, for TV, an antenna, a faint sky of stars behind the night look, and artwork that settles slightly off level when lifted. All of it stops for anyone who asks their device for less motion.
- **Shared links** show a preview. A link to a title shows its name and artwork even though the page itself asks whoever opens it to sign in. A link to a club, a profile, a list, or a Youniverse says which of those it is ("Join this club on Yousiverse") over the logo, and nothing about it; any other link shows the logo and the app's name.
- **Confirming and undoing:** deleting something asks first in the app's own dialog. Taking a title out of the library or off a list is one click with Undo offered for a few seconds.
- **Home:** a signed-in person's home page opens on the title they are in the middle of, with its next episode (which can be marked watched there), and their progress, then a shelf of their other titles in progress. Below it: what is coming up from their library in the next 90 days, "Ready when you are" (titles they want that are on a service they pay for, from availability the app already holds), what the people they follow did lately beside their notifications (new followers, alerts that came through, their clubs' latest discussions, each naming its club), and a shelf of suggestions. A new account sees ways to start: search, import, and the tour.
- **Sign-in:** with Google, or with a link sent by email. Entering an email address sends a link that signs the person in, creating their account the first time; there is no password. The link works once and for 10 minutes, and the database keeps only a hash of it. After sending, the form is replaced by "Check your email" with the address, a "Send again" button that unlocks after 30 seconds, and a way to use a different email. The Sign-in page in Settings shows email and join date, with sign out.
- **Limits on sign-in emails:** one address is sent at most three links in 15 minutes, and the app sends at most 95 emails a day in all, which is what its email service allows. The sign-in page says so when a limit is reached.
- **Names and usernames:** the first time someone signs in, by Google or by an emailed link, they are asked for a first name (required), a last name (optional), and a username before anything else is shown. Reviews, lists, and club posts are credited to the username, and a person's mark shows the initials of their name until they choose a picture. All three can be changed in Settings. Email addresses are never shown to others. A second step then asks which streaming services they pay for; it is optional, shown once, and can be changed in Settings.
- **Changing email:** in Settings. A link goes to the new address and the email changes when it is opened.
- **Your data:** Settings downloads everything a person has put in (library, ratings, watched episodes, reviews, lists, follows, alerts) as one file.
- **Deleting an account:** from Settings, after typing a word to confirm. It removes the person's library, ratings, reviews, lists, alerts, and follows for good. A club they run passes to its longest-standing other member; a club with nobody else is deleted.
- **An account is needed for everything:** every page but the front door, the privacy page, the help page, and the unsubscribe link in an alert email sends someone who is not signed in to sign in, and brings them back to the page they asked for afterwards. One visitor can ask for at most ten sign-in links an hour.
- **Credits page:** `/credits`, open without an account, credits every data provider in the wording its terms ask for (TMDB with its logo). The foot of every page is one line linking to it, Privacy, and Help. Watchmode and IsThereAnyDeal are also credited inside the where-to-watch and price panels.
- **Privacy page:** says in plain words what is kept, who can see it, which services carry it, and how to download or delete it. Linked from the front door and from the foot of every page.
- **Help is the tour:** one tour of the app in eleven steps, in a large window (finding a title, the library and its statuses, finishing with a rating, bringing your history, lists, Youniverses, For you and For us, friends and clubs, who sees what, where to watch, the calendar and alerts), each a heading, a line or two, a drawing of that part in the app's own style, and one large button that opens it. The rating step has no page of its own, so its drawing works: the needle can be dragged and saved, and nothing is stored. It opens by itself over Home the first time someone signs in on a browser (remembered in that browser, so a new device shows it once more), and again from Help in their menu, or "Take the tour" on an empty Home. Back, Next, the step dots, and the arrow keys move through it; Close (the ×) or Escape leave it. A step's button opens the page it is about and leaves a small "Back to the tour" pill that returns to that same step, and can be dismissed. `/help` shows the same tour, one step at a time, each step at its own address (`/help#lists`); it is open to visitors from "How it works" on the front door (without those buttons, which need an account) and is linked from the footer and search.
- **Error reports:** when the app fails for someone, the owner is told what broke and where (through Sentry), without anything that says who it failed for. The owner's Moderation page has a button that sends a test error.
- **Sign-in code:** the sign-in email carries a six-digit code beside its link. Typing the code on the sign-in page signs in there, so the link being opened by a mail scanner, or on another device, does not get in the way.
- **Finish dates:** the day a title is finished is recorded (and brought over by imports where the source has one). It is not shown anywhere yet.
- **Development sign-in:** outside production the sign-in link and code are printed to the server terminal instead of emailed, and no email is sent.

### Profiles

- **Public profile pages** at `/u/<username>` for everyone who has chosen a username, showing their display name, library (filterable by type and status), lists, reviews, and clubs. Visitors see what is public, friends also see what is friends only, and the owner sees their own profile as the public does. The profile of someone whose usual choice is private says so, and one kept mostly for friends says that; each thing can still be shared on its own. A Share button on every profile, your own or someone else's, copies its link.
- **Taste in numbers:** a profile shows how many titles of each medium the person has and what they rate them on average, how their ratings spread from 0 to 10, and the titles they rated highest. It counts only what the viewer may see.
- Usernames on reviews and lists link to the author's profile.
- **Profile pictures:** in Settings, under Profile, a person can keep their initials or choose a picture: one of thirty drawings in the app's own style (genre types such as a detective, an astronaut, a knight, a robot; never anyone's character), the poster of a title in their library (searchable), or a picture they upload (JPEG, PNG, or WebP, cropped to a square and shrunk on their device, at most 2 MB, kept in Vercel Blob; offered only where Blob is set up). The picture is shown wherever they are, to everyone with an account, and nothing is saved until Save. An upload is deleted when they choose another picture, when a reviewer removes it, and when they delete their account.

### Following

- **Follow anyone with a profile**, with no approval needed, and unfollow again. Two people who follow each other are friends.
- Profiles show how many followers a person has and how many people they follow. Each count opens that list in a window over the profile, with a way to follow each person; a link can open it directly (`/u/<username>?people=followers`).
- **Friends-only privacy:** a library entry, review, or list can be shown to everyone, to friends only, or to its owner alone. Friends-only content appears to friends on the owner's profile, on title pages, and at a list's link; everyone else sees nothing.
- **People page:** everything about other people in one place. It opens on **Activity**: what the people a person follows have lately added to their libraries (with their rating), reviewed, and made lists of, newest first, 40 at a time with a link to older activity. It only includes what the viewer is allowed to see.
- **Finding people:** the same page searches by name or username, never mixed in with titles, and lists a person's friends, who they follow, who follows them, and people they may know. The search page and the quick search each offer "Users" beside Titles and Creators.
- **New followers** are announced on Home and on the Notifications page, with a count beside Notifications until seen, and a button to follow back.
- **Blocking:** from someone's profile. The two stop following each other and neither sees the other's profile, library, reviews, or lists. The blocked person is not told. Blocks are lifted in Settings. Inside a club both still see each other's posts.
- **Reporting:** a person, their picture, or a review can be reported with a reason. Reports go to the reviewers and nobody reported is told who reported them.
- **People you may know:** beside the activity, the app suggests people the person does not follow yet: those who follow them, then those followed by the people they follow.

### Catalog

- **Search** for movies, TV shows, games, and books by title, with results as you type. The page searches one of three things, Titles, Creators, or Users, never mixed. Titles are grouped by type and each group appears as soon as its source answers. A filter narrows the search to one type. If one source is down, the rest still show and the page says what is missing. A book's result names its authors, and a title already in the person's library is marked. Youniverses that match are listed too. Results from every medium share one order by one score: mostly how closely the name answers what was typed, partly how well known the title is, each medium's fame measured on its own provider's scale (so the Hades everyone means comes before a namesake, its sequel before a namesake nobody knows, and the game Black Myth: Wukong before a little-known film of the same name).
- **Forgiving search:** words run together or split ("daddy daycare", "eldenring", "spiderman"), a slip or two of the keys ("intersteller", "harry poter", "teh matrix"), and a title's other names (a film's original title, a game's short name such as "BotW") all find the title. When a source finds nothing close it is asked again, at most twice, with a long word cut short; titles the app already holds are also looked through for names like the one typed, which forgives a slip anywhere. A book filed by Open Library under a name in another script is shown by its English edition's title and its author's usual Latin spelling (Kafka on the Shore by Haruki Murakami), and a book listed several times appears once. Books give up after five seconds and say so. Answers are kept for an hour.
- **Creators:** a search also names the creators it may have been about: directors, actors, and writers of films and shows, and authors of books, under their own choice on the search page and their own group in the quick search. Each is shown with their picture where there is one and with what they do. Searching for a director finds their films this way.
- **A creator's page is their Youniverse:** their picture, what they do, how much of what they made the person has finished ("12 of 31"), and everything they made, newest first, with what they did on each title ("Director", "as Neo") and the person's own status and rating beside it. It can be narrowed to one medium and one line of work (directing, writing, acting, producing). A title the person does not have can be put on their want list from the page, one at a time; nothing joins the catalog until then. A creator is fetched the first time their page is opened and refreshed once a month. Authors go by their Open Library key, which finds an author whose books are filed under a name in another script (Haruki Murakami), and have their Open Library photo; an older address that names an author leads to their page.
- **Movie pages:** poster, description, US release date, runtime, and genres.
- **Cast and crew:** a movie's or a show's page names whoever created or directed it, its writers, a few producers, and its leading cast with who they play, each with their picture and leading to their own page. They come with the title's own details, so they cost no extra request. A book's author, under its name, leads to the author's page.
- **TV show pages:** a wide picture, description, first air date, status, and genres. Every episode is on the page, a season at a time, with air date, runtime, and description, under a grid of all the episodes colored by everyone's average rating. Each season also has its own page.
- A title's page takes its color from its artwork, measured once when the title is saved.
- **Book pages:** cover, author, description, year first published, length, and subjects.
- **The app's own copies:** a stored book's cover is copied once to the app's own storage, because Open Library's image host is the slow one (where that storage is not set up, the cover comes from Open Library as before). The logos of streaming services are files of the app's own. Movie, show, and game artwork still comes from TMDB and IGDB, which are fast and expect it.
- **Game pages:** cover, description, US release date, developer, publisher, platforms, and genres.
- **Genres:** every provider's own words for a genre are read as one shared list of about thirty (Action, Fantasy, Science fiction, Role-playing ...). The Library, a profile's library, a list, a club's picks, Discover, For you, and For us each have one "Genre" menu that narrows the page to a genre, offering only the genres present, and the choice is in the address (`?genre=`).
- **Discover** (`/discover`, in the sidebar): what is Trending, New, Coming soon, and Acclaimed, for every medium together or one at a time, and for one genre. It is the same for everyone. Books have no Coming soon. The shelves are refreshed once a day and kept as the providers described them, so a title joins the catalog only when someone opens it.
- **More like this:** a title's page ends with up to twelve titles its provider calls similar (for a book, its author's other books), each marked with the person's status. They load after the page, so the page never waits for them.
- Titles are added to the catalog the first time someone opens them and refreshed weekly. Movie and TV data comes from TMDB, game data from IGDB, and book data from Open Library.

### Library

- **Personal library** across all four media types. Each title page has a status control: want, in progress, finished, or didn't finish, worded for the type (want to read, playing). A title can be shown to everyone, friends only, or its owner alone. "Remove from library", or pressing its status again, takes it out with its rating and review, with Undo; it asks first when there is a review.
- **Who sees what a person adds:** the first time someone saves anything (a status, a rating, an episode), they are asked once who should see what they add: everyone, friends, or only them. That becomes the starting choice for every new library entry, review, and list, and can be changed in Settings, under Privacy. Each thing can still be set on its own, and a review's visibility is chosen where it is written.
- **Library page** ("Your library") with a shelf per status that scrolls sideways, what is in progress first and largest, filterable by media type and by status, and sorted by most recently changed, by the person's rating, or by name. On a phone the status and sort choices fold behind one "Filter" button. Each title on a shelf has a menu that moves it to another status or removes it, without opening its page.
- **Progress:** a show's episodes can each be ticked as watched, from the show's page, an episode's page, or Home, and the show then says which episode is next. A whole season's aired episodes can be marked watched at once, or cleared at once, from the season's list. An episode's page leads to the episodes either side of it, across the end of one season into the start of the next. Ticking an episode of a show that is not in the library, or only wanted, puts it in progress.
- Library entries are public by default and appear on their owner's profile.

### Ratings

- **Ratings out of 10 in 0.25 steps** on every title, set on the title's page by dragging, clicking, or the arrow keys along a scale. Moving the needle changes nothing until **Save rating** is pressed, on a phone and on a computer alike; Cancel puts it back.
- **Finishing and rating are one act.** Marking a title finished asks for its rating in a dialog, with room for a review that is optional, and saves nothing until its button is pressed. Rating a title marks it finished, unless the person gave up on it, which it stays. A finished title's rating can be changed but not cleared; moving the title out of finished allows clearing it. Imports are exempt: an imported title can be finished without a rating.
- The scale is drawn over how everyone's ratings of the title spread from 0 to 10, and marks where the people the viewer follows rated it. A followed person's rating is shown only where their library entry for the title is visible to the viewer.
- **TV episode ratings:** each episode can be rated separately from the rating for the whole show: on its own page, or in a dialog from a show's or season's list of episodes and from the grid of episodes, without leaving the page. Rating an episode marks it watched. Ticking an episode watched never asks for a rating.
- Title and episode pages show the average rating and how many people rated, to everyone.

### Reviews

- **Text reviews** on every title: one per person, which can be edited or deleted. A review needs a rating, given on the dial above it, and finishes the title as a rating does; a rating never needs a review. While there is a review, its rating can be changed but not cleared. Reviews are public by default and can be limited to friends or to the author alone.
- **TV episode pages**, opened from a season, where an episode can be rated and reviewed separately from its show.
- **Spoilers:** a review's author can mark it "Contains spoilers". Its words then wait behind "Show spoilers" for anyone who has not finished the title (for an episode's review, watched the episode); its author and everyone who has finished it read it as usual. The same holds wherever a review is quoted: Home, a profile's Reviews tab.
- **Replies:** anyone who can read a review can reply under it, one level deep, in plain words (up to 1,000 characters). Replies open from a line under the review. A reply can be deleted by whoever wrote it and by the review's author, and reported like a review; two people who have blocked each other do not see each other's replies. The review's author finds new replies in Notifications.
- **Recommend to a friend:** "Recommend" on a title's page sends it to one or more friends (people who follow each other), with a note of up to 280 characters, once per friend and title. The friend finds it in Notifications under Recommended, can add it to their want list or dismiss it (with Undo), and the sender is not told which.
- On a title's or episode's page the person's own review sits under their rating. Other people's are closed behind one line that opens them, people they follow first.

### Lists

- **Custom lists** holding any mix of movies, shows, games, and books, each with a name and an optional description. A list can be made for some kinds of title only (a list of games, a list of films and shows); it then takes only those, and a kind cannot be unticked while the list holds titles of it. Titles appear in the order they were added.
- **Adding to a list** two ways: from the list's own page, by searching (the search looks only for the kinds the list is for), or from a title's page, where ticking lists changes nothing until Save is pressed and lists that are not for that kind of title are shown but cannot be ticked.
- **Lists page** showing a person's lists, the last changed first and larger, and how many titles each holds, with a way to create a new one. Lists are one person's own collections; clubs are for choosing with others, and each page leads to the other, and the lists made by people they follow. Anyone else's lists are found on their profile.
- A new list starts on the person's usual visibility: everyone with an account, friends, or only them. It can be changed, renamed, or deleted by its owner.

### Where to watch

- **Movie and TV show pages list where to watch** in the US: streaming subscriptions, free services, services that need a TV provider login, and rent and buy prices, each linking to the title on that service. Prices for TV shows are for one episode. Data comes from Watchmode and is checked at most once a week per title. Every service and store is shown with its own icon.
- **Game pages list what the game costs in US PC stores**, cheapest first, with any discount and the lowest price it has ever had. Each store links to the game there. Data comes from IsThereAnyDeal, found through the game's Steam id, so games that were never on Steam have no prices. Console prices are not covered, and the page says so.
- **Your subscriptions:** in Settings a person ticks the streaming services they pay for. A movie or show on one of them then opens its where-to-watch panel with "Included with your subscriptions" and one button for each of their services that has it, with the service's logo, to watch it there; the rows below list everywhere else. A person's subscriptions are never shown to anyone else.
- Book prices are not covered.

### Release calendar

- **A calendar of the next 90 days**, by week and then by month: movies and games on their release dates, and shows by episode, with a show's episodes on one day listed together. Each entry links to its title and says how far off it is; one that is not in the person's library can be put on their want list from there. Small month grids beside the list mark the days with something on them. Dates are US calendar days.
- A person sees the titles in their library that they have not dropped, filtered by movies, TV, or games.
- Every morning the app fetches fresh details for up to 150 library titles whose dates could still change: shows that have not ended, and movies and games not yet out, just out, or undated. That is how new seasons and moved dates reach the calendar.
- Books are not on the calendar: their source gives no release dates.

### Alerts

- **Availability alerts:** from a movie's or show's page a person asks to be told when it reaches one of the services they subscribe to, or when it can be streamed at all (on a subscription or a free service).
- **Price alerts:** from a game's page a person names a price and is told when a PC store sells the game for that or less.
- An alert that would have nothing to wait for is refused with the reason: the title is already there, or already that cheap. A person can hold up to 100 alerts.
- **Checked once a day.** Every morning the app refreshes availability and prices for the titles people are waiting on and emails each person once about everything of theirs that came through. An alert fires once, then stays on record until it is removed or set again.
- **Notifications page** (`/notifications`; the old `/alerts` address leads there) with five tabs, each counting what is new: **Alerts** (what came through, and the alerts still waiting), **New followers**, **Clubs** (invitations, and the discussions in the person's clubs that other members posted in over the last two weeks, each saying how many posts are new, and the picks their clubs moved on to), **Recommended** (titles friends recommended), and **Replies** (to their reviews). It opens on the first tab with something new, and that tab is then in the address, so it stays put. An alert that came through counts as new until the person has been shown it. The Alerts tab lists what came through and the alerts still waiting, with a "New alert" button and a switch for alert emails. Every alert email has a link that stops them without signing in. With emails off, alerts still show on the page.
- The availability source allows 2,500 requests a month, so at most 60 movies and shows are refreshed a day for alerts, the longest unchecked first. With more than that waiting, each is checked less often than daily. At most 60 alert emails go out a day; the rest wait for the next morning.

### Clubs

- **Clubs** are groups around some kinds of titles. Whoever starts a club names it, describes it, picks which media types it covers (a book club covers only books) and who can join. Its banner is drawn by the app from what it covers: a patch of sky with one object for each kind of title, in that medium's color (a film reel, a TV set, a controller, an open book). Nothing is chosen for them in advance. They become its admin.
- A club is **public**, so anyone can find and join it, or **invite only**, so it can be seen and joined only through its invite link or a member's invitation. The admin can make a new link, which stops the old one working.
- **Inviting friends:** any member can invite their own friends (people who follow them and whom they follow). The friend finds the invitation on their Notifications page and on the club's page, and is not a member until they accept; declining is silent.
- The clubs page lists a person's clubs and the public clubs they could join, each under its banner with how many discussions it has. A club's page shows what it covers under its banner, its admin, and its members.
- **Clubs on profiles:** a profile's Clubs tab lists the clubs the person is in: public ones, and invite-only ones only to someone who is a member too. On their own profile a person sees what others see.
- **Club picks:** any member can pick a title for a club, either by searching on the club's page (only for the kinds the club covers) or from the title's page. The title's page always offers "Pick for a club" and lists every club the person is in; one that does not cover that kind is shown but cannot be ticked, as with lists; ticking clubs changes nothing until Save is pressed. The club's page shows its picks with the average of its members' ratings, and can be narrowed to one medium; with every medium shown, each pick carries its medium's icon. A member can remove their own picks and the admin any pick. If a club stops covering a media type, picks of that type stop showing.
- **Club discussions:** any member can start a discussion with a title and an opening post, and members reply underneath. A discussion can be about one of the club's picks, which it then shows and links to. A club lists its discussions with the most recently active first, each led by the pick it is about (its artwork and name), then its title, then who started it and when it was last replied to. Anyone with an account can read a public club's discussions; an invite-only club's are for its members. A post can be deleted by whoever wrote it or by the club's admin, and it stays, without a name, if its author's account is deleted. Posts cannot be edited. The member who wrote a post can edit it, and it is then marked "edited"; the admin can delete posts but not rewrite them. Removing a member also withdraws their invitation and replaces the invite link.
- **Current pick:** a club's admin can make any pick the one the club is on now, or clear it. The club's page then leads with it: its artwork, the members' average rating, each member's own rating (only where that member lets the viewer see the title in their library), and the club's latest discussion about it. Discussions, picks, and members follow. The club's tile names it, and the other members are told on Home and in Notifications. There is no finish-by date, progress, or voting.
- Members can leave. The admin can change the club's details, remove members, and delete the club. Starting or joining a club needs a username, because members are shown by username.

### Youniverses

- **A Youniverse** is one story universe: every title joined by verified links, across all four media types: the books, the films made from them, the show, the game. Everyone shares the same Youniverses; the Youniverses page lists them all under Stories, each with the viewer's own progress through it. Its second tab, Creators, lists the creators behind three or more titles in the viewer's library, most titles first, each leading to that creator's page.
- **A universe's page** draws its titles as a map of what is based on what and what follows what, then lists them in release order with the person's status and rating beside each, and what each is based on or follows. The list can be narrowed to some media types (any number at once, only those the universe has); with none chosen it shows them all. Titles they do not have can be put on their want list one at a time or all at once. Reviewers, and nobody else, can edit its name and description; until then it goes by its first title.
- **On a title's page** a strip shows the rest of its universe around it: what it is based on, its adaptations, what it follows and what follows it. Two titles are linked at most once.
- **Links are verified before they appear.** Suggestions come from Wikidata and stay hidden until a reviewer approves them; a rejected suggestion is not raised again. Each says which Youniverse it is about (the one its titles are in, or the series Wikidata names) and what approving it would do. A reviewer can also link two titles by hand, and remove a link.
- **Reviewers and the owner:** the owner is whoever signs in with an address set where the app is deployed. The owner can do everything a reviewer can and chooses the reviewers, by username. Reviewers reach their pages (Youniverse links, reports) from Moderation in the sidebar; nobody else sees them. A reviewer can close a report, remove the review it is about, or put a reported picture back to the person's initials (if they still show it).
- **Reviewing** happens on one page, open only to the people named in the app's settings. It looks titles up on Wikidata while the page is open, one at a time, newest first, and each title again a month later.

### Recommendations

- **For you:** a page of titles like the ones a person rated 7 or higher, drawn from up to twelve of their highest ratings, taken evenly from every medium they like. Each liked title vouches for the titles its provider calls similar, more for a higher rating and for a place nearer the top of the provider's list. The best of every medium lead the page and Home ("Top picks for you", saying what each is like), titles several favorites agree on before the rest; two books by one author count once, and the two lowest-rated titles count against what is like them; everything else is in one row per liked title ("Because you rated Hades 8"), strongest first. It leaves out anything already in their library or rated by them, and shows each suggestion once. For movies and shows, TMDB's recommendations are blended with its similar titles, and anything with fewer than 30 votes or an average under 6.5 is left out.
- **Narrowing For you:** the page can be kept to one medium and to one genre.
- **In other media:** For you has a row of the other titles in the franchises a person rated 7 or higher (the book of a film they loved, the show of a game), from verified franchise links only, each saying which title it comes from.
- **Hiding a suggestion:** the × on a suggestion (on For you, Home, and For us) stops that title being suggested to that person again, with Undo. "Hidden titles" on For you lists them, each with Restore. Only the person sees what they hid.
- Movie and show suggestions are TMDB's recommendations and game suggestions are IGDB's similar games. Open Library has no similar books, so a liked book suggests its author's other books that have an English edition.
- A title's suggestions are fetched the first time they are needed and kept for a month. If a source is down, the page shows the rest and says some are missing.
- **For us:** a page of its own. The person chooses one friend or several, up to five, and sees what the group could enjoy together: first "You might all like", then the titles on their want lists, the ones more of them want first. Suggestions are worked out for each person from their own highest ratings (the same number for each), each person's scores are scaled so nobody's taste outweighs the rest, and a title's score for the group is the average of everyone's, raised for each extra person it suits and held back for a medium one of them hardly keeps. Each person's two lowest-rated titles (under 5) count against what is like them, and the person it suits least counts twice when it goes against their taste, so a title like something one of them disliked is left out. Each suggestion names up to two of the liked titles behind it and whose they are, and the page says when someone has rated nothing of the chosen media 7 or higher. The page can be kept to some media types and to one genre. Friends already in the group are shown as chips, each taken out with a press, and a box finds a friend to add by name. Nothing is shown until someone is chosen, and nothing any of them has been through is suggested, unless "Include what we've seen" is on: then a title some of them (not all) finished can come back, saying who finished it. A title several of them want that another has finished or given up on comes last among the wanted titles, saying who. The person themselves is chosen to begin with, as "Me", and can step out, which gives suggestions for the chosen friends alone. Only friends (people who follow each other) can be chosen, and only what each friend lets the person see is used.

### Imports

- **Import from Letterboxd, IMDb, Goodreads, and StoryGraph:** a person uploads the files those services export (Letterboxd's zip as it is), and the films, shows, and books in them are matched to the catalog and added to their library with status, rating, and review. The person chooses who can see what is imported.
- **Import from Steam:** a person pastes their Steam profile address or ID, and the games on the account are added. Games never played go in as wanted; played games go in at a status the person picks, because Steam cannot tell finished from unfinished. The profile's game details must be public.
- **Import from Trakt:** a person enters their Trakt username, and the movies and shows they watched, rated, and put on their watchlist are added. A show counts as finished once every aired episode has been played. The Trakt profile has to be public.
- Matching runs while the import's page is open and shows its progress; leaving and coming back carries on. The page then lists what was added, what was already there, and what could not be matched, with a search link for each unmatched title.
- An import never changes anything already in the library: an existing status, rating, or review is kept.
- Letterboxd films are matched by title and year, IMDb titles by their IMDb id, and books by ISBN or, failing that, by exact title and author. A match has to be confident: anything doubtful is reported as not found instead of guessed. Single episodes and games in an IMDb export are left out, as are unrated books on shelves of a person's own making.

### iPhone app

- **A first version, not yet released:** an iPhone app (`apps/mobile`) that signs in with the six-digit code from the sign-in email and stays signed in. Someone new gives a first name and chooses a username first, as on the web.
- **Home** shows what is in progress and what is coming up for titles in the library. **Search** finds movies, shows, games, and books at once. **Library** lists everything by status with the person's rating. **Notifications** lists alerts that came through, new followers (with Follow back), club invitations, new current picks, and discussions with new posts (which open on the web), titles friends recommended, and replies to the person's reviews; its tab shows how many are new. **You** shares a link to the person's own profile.
- **A title's page** shows its artwork and description, sets its status, rates it from 0 to 10 in quarter points, and lists a few titles like it. Finishing asks for the rating, and the first save asks who can see what the person adds, as on the web.
- Everything else (reviews, lists, clubs, Youniverses, where to watch, alerts, settings, removing a title) is on the web only for now. It runs in the iOS simulator; it is not on TestFlight or the App Store.

## Future features

### Library and catalog

- **Google Books** as a second source for books, if Open Library's data proves thin.
- **Reordering the titles on a list** by hand.
- **Watched episodes from Trakt:** an import brings in which shows were watched, but not which episodes.

### Ratings and reviews

- **Optional rating questionnaire:** a few short questions per medium on its key axes (e.g. movies: plot, acting, action, visuals). Kept light, never required.

### Where to watch, play, or read

- **More kinds of alert:** a title leaving a service, a new season, a game reaching its lowest price ever.
- **Console game and book prices.** Both have thinner data than PC games; show clearly what isn't covered.

### Accounts and sign-in

- **Apple sign-in**, added later; it needs a paid Apple Developer membership. Apple requires it (or an equivalent) in any iOS app that offers Google sign-in, so it must be in place before an iOS app ships.
- Passkeys are not planned.

### Social

- **Club invites by email**, and editing a discussion post after it is sent.

### Recommendations

- **Similar books** beyond the same author, if a source for them turns up.

### Imports and connected accounts

- **Import private Trakt profiles** by signing in to Trakt (today only public profiles can be imported).
- **Keep connected accounts in sync automatically** (today a Steam import is run by hand and can be run again). Xbox and PlayStation only have unofficial APIs, so treat them as experimental. Epic and Kindle currently have no usable API.

### Platforms

- **Push notifications on the iPhone:** the app lists notifications but does not yet send any to the lock screen; that needs an Apple developer account.
- **The rest of the iPhone app:** the features still only on the web, Google and Apple sign-in, a release on TestFlight and the App Store, and then Android.
