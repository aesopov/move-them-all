extends SceneTree
var failures := 0
func check(value: bool, message: String) -> void:
	if not value:
		failures += 1
		push_error(message)
func _initialize() -> void:
	_run.call_deferred()
func _run() -> void:
	var platform = load("res://web/gamepush/platform.gd").new()
	var menu := Control.new()
	root.add_child(menu)
	check(platform.entry_ready(menu, false), "Visible menu is ready")
	menu.hide()
	check(not platform.entry_ready(menu, false), "Hidden redirecting menu is not ready")
	menu.show()
	check(not platform.entry_ready(menu, true), "Asset loading blocks readiness")
	var script := GDScript.new()
	script.source_code = "extends Control\nvar _intro: Node\n"
	script.reload()
	var game = script.new()
	game.scene_file_path = "res://scenes/game.tscn"
	root.add_child(game)
	check(not platform.entry_ready(game, false), "Level without intro is not ready")
	var intro_script := GDScript.new()
	intro_script.source_code = "extends Node\nvar _appeared := false\n"
	intro_script.reload()
	var intro = intro_script.new()
	game.add_child(intro)
	game._intro = intro
	check(not platform.entry_ready(game, false), "Intro animation blocks readiness")
	intro._appeared = true
	check(platform.entry_ready(game, false), "Interactive intro is ready")
	game.free()
	menu.free()
	platform.free()
	print("GamePush readiness failures: ", failures)
	quit(1 if failures else 0)
