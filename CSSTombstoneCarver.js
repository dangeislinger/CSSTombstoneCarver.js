/**
 * CSSTombstoneCarver.js
 *
 * WHAT IT DOES
 *   Adds a "Carve Tombstone" link to the Actions section of the Tools menu on
 *   article, talk, draft and draft talk pages. Clicking it adds highlighting
 *   rules for the current page below the GRAVEYARD line in your common.css.
 *
 * INSTALL
 *   Add this line to Special:MyPage/common.js
 *     importScript( 'User:Widgetkid/CSSTombstoneCarver.js' );
 *
 * HOW THE CODE IS ORGANIZED
 *   1. Settings            - the things you are most likely to change
 *   2. Should we run?      - stop early on pages where the script isn't needed
 *   3. Building the lines  - create the new CSS text
 *   4. Saving              - read common.css, add the lines, save it
 *   5. Click handling      - what happens when you click the link
 *   6. Adding the link     - put "Carve Tombstone" in the menu
 *
 * READING TIPS
 *   - Text after // or between slash-star and star-slash is a comment. The
 *     browser ignores it, so you can edit comments without breaking anything.
 *   - "var name = value;" creates a variable: a named box holding a value.
 *   - "function name( x ) { ... }" is a reusable set of steps. x is its input,
 *     and "return" hands a result back.
 *   - "mw" is MediaWiki's built-in toolbox. "$" is jQuery, a helper library
 *     that Wikipedia already loads.
 */

// Tells the code-checking tool that "mw" and "$" are defined elsewhere.
/* global mw, $ */

// This wrapper keeps the script's variables private, so they can't clash with
// your other user scripts. It closes on the very last line of the file.
( function () {
	// Makes the browser report common mistakes instead of silently ignoring them.
	'use strict';

	// =====================================================================
	// 1. SETTINGS
	// =====================================================================

	// The line in common.css that new rules are added below.
	// Used when the script has to create the line.
	var MARKER = '/* GRAVEYARD */';

	// The pattern used to FIND that line. It is a "regular expression".
	//   ^ and $   = start and end of a line (so nothing else may be on it)
	//   \/ and \* = a literal / and * (the backslash removes special meaning)
	//   m         = check every line of the file, not just the file as a whole
	// If you change MARKER above, change this to match.
	var MARKER_REGEX = /^\/\* GRAVEYARD \*\/$/m;

	// The styling given to each tombstoned link. Change the colors here.
	// This only affects lines added from now on.
	var STYLE = '{color: #04D9FF; background: black;}';

	// The link to this script that appears in your edit summaries.
	var SCRIPT_LINK = '[[User:Widgetkid/CSSTombstoneCarver.js|CSSTombstoneCarver]]';

	// Wikipedia numbers each "namespace" (type of page):
	// 0 = article, 1 = talk, 118 = draft, 119 = draft talk.
	var ARTICLE_SPACES = [ 0, 1 ]; // these get 2 lines
	var DRAFT_SPACES = [ 118, 119 ]; // these get 4 lines

	// =====================================================================
	// 2. SHOULD WE RUN?
	// =====================================================================

	// Ask MediaWiki which namespace the current page is in.
	var namespace = mw.config.get( 'wgNamespaceNumber' );

	// Ask for your username. It is empty if you are logged out.
	var userName = mw.config.get( 'wgUserName' );

	// True if this is a draft or draft talk page.
	// indexOf gives -1 when a value is NOT in a list.
	var isDraft = DRAFT_SPACES.indexOf( namespace ) !== -1;

	// Becomes true while a save is in progress, to ignore double clicks.
	var busy = false;

	// Stop here if logged out, or if the page is in none of the four spaces.
	// "!" means "not", "||" means "or", "&&" means "and".
	if ( !userName || ( !isDraft && ARTICLE_SPACES.indexOf( namespace ) === -1 ) ) {
		return;
	}

	// =====================================================================
	// 3. BUILDING THE LINES
	// =====================================================================

	// Makes a page name safe to put inside double quotes in CSS. Without this,
	// a title containing a quote mark would break your stylesheet.
	function escapeCss( text ) {
		return text
			// Put a backslash before every backslash and double quote.
			.replace( /[\\"]/g, '\\$&' )
			// Turn invisible "control characters" into CSS number codes.
			// Page titles shouldn't contain any; this is a safety net.
			.replace( /[\u0000-\u001F\u007F]/g, function ( character ) {
				return '\\' + character.charCodeAt( 0 ).toString( 16 ) + ' ';
			} );
	}

	// Creates the new CSS lines for one page name.
	function buildLines( name ) {
		// Choose which versions of the title to highlight.
		// "condition ? a : b" means: if condition is true use a, otherwise b.
		var prefixes = isDraft ?
			[ '', 'Talk:', 'Draft:', 'Draft talk:' ] :
			[ '', 'Talk:' ];

		// Make one line for each prefix, for example:
		//   a[title="Talk:Foo"] {color: #04D9FF; background: black;}
		return prefixes.map( function ( prefix ) {
			return 'a[title="' + prefix + escapeCss( name ) + '"] ' + STYLE;
		} ).join( '\n' ); // '\n' means "new line"
	}

	// Inserts the new lines into the existing text of common.css.
	// Returns the new text, and whether the GRAVEYARD line had to be created.
	function addToCss( css, lines ) {
		// True if the GRAVEYARD line is not in the file.
		var missing = !MARKER_REGEX.test( css );
		var text;

		if ( missing ) {
			// Put the marker and new lines at the very top, then the old
			// content (if there is any) underneath.
			text = MARKER + '\n' + lines + ( css ? '\n' + css : '' );
		} else {
			// Swap the marker for "marker + new lines", so the new lines sit
			// directly below it. Using a function here keeps any "$" in a
			// page name from being treated as a special code.
			text = css.replace( MARKER_REGEX, function () {
				return MARKER + '\n' + lines;
			} );
		}

		return { text: text, missing: missing };
	}

	// =====================================================================
	// 4. SAVING
	// =====================================================================

	// Reads the latest common.css, adds the lines and saves it.
	//   api   = the tool that talks to Wikipedia's servers
	//   name  = the page name to tombstone
	//   retry = whether to try again if the file changed while we were working
	// Talking to the server takes time, so ".then( ... )" means
	// "when the answer arrives, do this".
	function save( api, name, retry ) {
		// The file to edit: the logged-in user's common.css.
		var cssPage = 'User:' + userName + '/common.css';

		// Step 1: fetch the current contents of the file.
		return api.get( {
			action: 'query', // we are asking for information
			prop: 'revisions', // specifically, about page versions
			titles: cssPage, // of this page
			rvprop: 'content|timestamp', // we want its text and last edit time
			rvslots: 'main', // the main content of the page
			curtimestamp: true, // also tell us the server's time now
			formatversion: 2 // use the simpler, newer reply layout
		} ).then( function ( data ) {
			// Step 2: pick the file out of the reply.
			var page = data.query.pages[ 0 ];

			// "revision" is empty (null) if you have no common.css yet.
			var revision = page.missing ? null : page.revisions[ 0 ];

			// Step 3: build the new version of the file.
			var result = addToCss(
				revision ? revision.slots.main.content : '',
				buildLines( name )
			);

			// Step 4: describe the edit we want to make.
			var params = {
				action: 'edit',
				title: cssPage,
				text: result.text, // the full new contents
				// The edit summary shown in the page history.
				summary: 'Carved tombstone for [[' + name + ']] using ' + SCRIPT_LINK,
				minor: true, // mark as a minor edit (false = not minor)
				watchlist: 'watch', // always watch ('nochange' = leave as is)
				starttimestamp: data.curtimestamp, // when we started editing
				assert: 'user', // fail if you've been logged out
				formatversion: 2
			};

			if ( revision ) {
				// These stop us overwriting an edit made elsewhere since we
				// read the file, or recreating a file that was just deleted.
				params.basetimestamp = revision.timestamp;
				params.nocreate = true;
			} else {
				// New file: only create it if it still doesn't exist.
				params.createonly = true;
			}

			// Step 5: save. The "token" is a security key that Wikipedia
			// requires for edits; postWithEditToken adds it for us.
			return api.postWithEditToken( params ).then(
				// If the save worked:
				function () {
					return result.missing;
				},
				// If the save failed:
				function ( code, details ) {
					// Someone (perhaps you, in another tab) changed the file
					// first. Start over once with the newest version.
					if ( retry && ( code === 'editconflict' || code === 'articleexists' ) ) {
						return save( api, name, false );
					}
					// Otherwise pass the error on to carve() below.
					return $.Deferred().reject( code, details );
				}
			);
		} );
	}

	// =====================================================================
	// 5. CLICK HANDLING
	// =====================================================================

	// Runs each time you click "Carve Tombstone".
	function carve() {
		var api = new mw.Api();

		// The page name WITHOUT its namespace ("Talk:Foo" gives "Foo").
		var name = mw.config.get( 'wgTitle' );

		// Do nothing if the previous click is still saving.
		if ( busy ) {
			return;
		}
		busy = true;

		// "true" allows one retry on an edit conflict.
		save( api, name, true ).then(
			// Success: show the pop-up message(s).
			function ( missing ) {
				busy = false;
				if ( missing ) {
					mw.notify( 'Missing GRAVEYARD section created in common.css' );
				}
				mw.notify( 'Tombstone carved for ' + name, { type: 'success' } );
			},
			// Failure: show an error that stays until you click it.
			function ( code ) {
				busy = false;
				mw.notify( 'Tombstone not carved for ' + name + ' (error: ' + code + ')', {
					type: 'error',
					autoHide: false
				} );
			}
		);
	}

	// =====================================================================
	// 6. ADDING THE LINK
	// =====================================================================

	// Wait until the two MediaWiki tools we need are loaded AND the page has
	// finished loading.
	$.when( mw.loader.using( [ 'mediawiki.api', 'mediawiki.util' ] ), $.ready ).then( function () {
		var link = mw.util.addPortletLink(
			'p-cactions', // menu section: Actions ('p-tb' would be General)
			'#', // no web address; the click is handled below
			'Carve Tombstone', // the text you see
			'ca-carve-tombstone', // unique ID, useful for reordering menus
			'Add this page to the GRAVEYARD section of your common.css' // hover text
		);

		// "link" is empty if the menu section couldn't be found.
		if ( link ) {
			link.addEventListener( 'click', function ( event ) {
				event.preventDefault(); // don't follow the "#" address
				carve();
			} );
		}
	} );
}() );
