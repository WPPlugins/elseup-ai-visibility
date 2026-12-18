<?php
/**
 * Plugin Name: ElseUp AI Visibility
 * Description: Review technical search readiness on up to five public pages at a time, directly in your browser.
 * Version: 0.3.0
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Author: ElseUp Labs
 * License: GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: elseup-ai-visibility
 */
defined( 'ABSPATH' ) || exit;

/** Register the read-only Tools screen. */
function elseup_ai_visibility_menu() {
    add_management_page( 'ElseUp AI Visibility', 'ElseUp AI Visibility', 'manage_options', 'elseup-ai-visibility', 'elseup_ai_visibility_screen' );
}
add_action( 'admin_menu', 'elseup_ai_visibility_menu' );

/** Load local assets only on our Tools screen. */
function elseup_ai_visibility_assets( $hook ) {
    if ( 'tools_page_elseup-ai-visibility' !== $hook || ! current_user_can( 'manage_options' ) ) {
        return;
    }
    wp_enqueue_script( 'elseup-ai-visibility', plugins_url( 'scan.js', __FILE__ ), array(), '0.3.0', true );
    wp_enqueue_style( 'elseup-ai-visibility', plugins_url( 'scan.css', __FILE__ ), array(), '0.3.0' );
}
add_action( 'admin_enqueue_scripts', 'elseup_ai_visibility_assets' );

/** Offer the homepage and WordPress permalinks, not arbitrary URLs. */
function elseup_ai_visibility_screen() {
    if ( ! current_user_can( 'manage_options' ) ) {
        return;
    }
    $targets = array( home_url( '/' ) => '/' );
    $items   = get_posts(
        array(
            'post_type'      => array( 'page', 'post' ),
            'post_status'    => 'publish',
            'has_password'   => false,
            'posts_per_page' => 250,
            'orderby'        => 'modified',
            'order'          => 'DESC',
        )
    );
    foreach ( $items as $item ) {
        $url = get_permalink( $item );
        if ( $url && ! isset( $targets[ $url ] ) && '' === $item->post_password ) {
            $targets[ $url ] = $item->post_title ? $item->post_title : $url;
        }
    }
    ?>
    <div class="wrap" id="elseup-scan" data-language="<?php echo esc_attr( get_user_locale() ); ?>">
        <h1>ElseUp AI Visibility</h1>
        <noscript><?php esc_html_e( 'Please enable JavaScript to scan public pages.', 'elseup-ai-visibility' ); ?></noscript>
        <section hidden id="elseup-panel">
            <p id="elseup-intro"></p>
            <label for="elseup-targets" id="elseup-label"></label>
            <select multiple size="6" id="elseup-targets">
            <?php foreach ( $targets as $url => $title ) : ?>
                <option value="<?php echo esc_url( $url ); ?>" <?php selected( home_url( '/' ), $url ); ?>><?php echo esc_html( $title ); ?></option>
            <?php endforeach; ?>
            </select>
            <button type="button" id="elseup-run"></button>
            <p id="elseup-state" role="status"></p>
            <div id="elseup-results"></div>
        </section>
    </div>
    <?php
}
