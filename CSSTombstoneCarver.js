/**
 * CSSTombstoneCarver.js
 * Adds a "Carve Tombstone" link to the Tools menu on article, talk, draft and
 * draft talk pages. It adds highlighting rules for the current page below the
 * GRAVEYARD line in your common.css.
 *
 * Install: add this line to Special:MyPage/common.js
 *   importScript( 'User:Widgetkid/CSSTombstoneCarver.js' );
 */
/* global mw */
( function () {
	'use strict';

	var MARKER = '/* GRAVEYARD */';
	var MARKER_REGEX = /^\/\* GRAVEYARD \*\/$/m;
	var STYLE = '{color: #04D9FF; background: black;}';
	var SCRIPT_LINK = '[[User:Widgetkid/CSSTombstoneCarver.js|CSSTombstoneCarver]]';

	// Namespace numbers: 0 = article, 1 = talk, 118 = draft, 119 = draft talk
	var ARTICLE_SPACES = [ 0, 1 ];
	var DRAFT_SPACES = [ 118, 119 ];

	var namespace = mw.config.get( 'wgNamespaceNumber' );
	var userName = mw.config.get( 'wgUserName' );
	var isDraft = DRAFT_SPACES.indexOf( namespace ) !== -1;
	var busy = false;

	if ( !userName || ( !isDraft && ARTICLE_SPACES.indexOf( namespace ) === -1 ) ) {
		return;
	}

	// Escape text for use inside a double-quoted CSS string
	function escapeCss( text ) {
		return text
			.replace( /[\\"]/g, '\\$&' )
			.replace( /[\u0000-\u001F\u007F]/g, function ( character ) {
				return '\\' + character.charCodeAt( 0 ).toString( 16 ) + ' ';
			} );
	}

	function buildLines( name ) {
		var prefixes = isDraft ?
			[ '', 'Talk:', 'Draft:', 'Draft talk:' ] :
			[ '', 'Talk:' ];

		return prefixes.map( function ( prefix ) {
			return 'a[title="' + prefix + escapeCss( name ) + '"] ' + STYLE;
		} ).join( '\n' );
	}

	function addToCss( css, lines ) {
		var missing = !MARKER_REGEX.test( css );
		var text;

		if ( missing ) {
			text = MARKER + '\n' + lines + ( css ? '\n' + css : '' );
		} else {
			// A function replacement keeps "$" in page names literal
			text = css.replace( MARKER_REGEX, function () {
				return MARKER + '\n' + lines;
			} );
		}

		return { text: text, missing: missing };
	}

	// Read the latest common.css, add the lines and save. Retries once on an edit conflict.
	function save( api, name, retry ) {
		var cssPage = 'User:' + userName + '/common.css';

		return api.get( {
			action: 'query',
			prop: 'revisions',
			titles: cssPage,
			rvprop: 'content|timestamp',
			rvslots: 'main',
			curtimestamp: true,
			formatversion: 2
		} ).then( function ( data ) {
			var page = data.query.pages[ 0 ];
			var revision = page.missing ? null : page.revisions[ 0 ];
			var result = addToCss(
				revision ? revision.slots.main.content : '',
				buildLines( name )
			);
			var params = {
				action: 'edit',
				title: cssPage,
				text: result.text,
				summary: 'Carved tombstone for [[' + name + ']] using ' + SCRIPT_LINK,
				minor: true,
				watchlist: 'watch',
				starttimestamp: data.curtimestamp,
				assert: 'user',
				formatversion: 2
			};

			if ( revision ) {
				params.basetimestamp = revision.timestamp;
				params.nocreate = true;
			} else {
				params.createonly = true;
			}

			return api.postWithEditToken( params ).then(
				function () {
					return result.missing;
				},
				function ( code, details ) {
					if ( retry && ( code === 'editconflict' || code === 'articleexists' ) ) {
						return save( api, name, false );
					}
					return $.Deferred().reject( code, details );
				}
			);
		} );
	}

	function carve() {
		var api = new mw.Api();
		var name = mw.config.get( 'wgTitle' ); // page name without the namespace

		if ( busy ) {
			return;
		}
		busy = true;

		save( api, name, true ).then(
			function ( missing ) {
				busy = false;
				if ( missing ) {
					mw.notify( 'Missing GRAVEYARD section created in common.css' );
				}
				mw.notify( 'Tombstone carved for ' + name, { type: 'success' } );
			},
			function ( code ) {
				busy = false;
				mw.notify( 'Tombstone not carved for ' + name + ' (error: ' + code + ')', {
					type: 'error',
					autoHide: false
				} );
			}
		);
	}

	$.when( mw.loader.using( [ 'mediawiki.api', 'mediawiki.util' ] ), $.ready ).then( function () {
		var link = mw.util.addPortletLink(
			'p-tb',
			'#',
			'Carve Tombstone',
			't-carve-tombstone',
			'Add this page to the GRAVEYARD section of your common.css'
		);

		if ( link ) {
			link.addEventListener( 'click', function ( event ) {
				event.preventDefault();
				carve();
			} );
		}
	} );
}() );
