extends SceneTree
var failures := 0

func check(ok: bool, message: String) -> void:
	if not ok:
		failures += 1
		push_error(message)

func _initialize() -> void:
	_run.call_deferred()

func _run() -> void:
	var sound = load("res://web/gamepush/sound.gd").new()
	sound.settings_path = "user://test_gamepush_sound.cfg"
	root.add_child(sound)
	sound._music_player.stream = AudioStreamGenerator.new()
	sound._interacted = true
	sound._apply_sdk_sound({"musicMuted": false, "sfxMuted": false})
	check(sound._music_player.playing and not sound._music_player.stream_paused, "Music starts unmuted")
	sound._apply_sdk_sound({"musicMuted": true, "sfxMuted": false})
	check(sound._music_player.stream_paused, "SDK music mute pauses playback")
	check(not AudioServer.is_bus_mute(sound._sfx_bus), "Music mute leaves SFX enabled")
	sound._apply_sdk_sound({"musicMuted": false, "sfxMuted": true})
	check(not sound._music_player.stream_paused, "Music resumes independently")
	check(AudioServer.is_bus_mute(sound._sfx_bus), "SDK SFX mute applies to its bus")
	sound.set_platform_paused(true)
	sound._apply_sdk_sound({"musicMuted": false, "sfxMuted": false})
	check(sound._music_player.stream_paused, "SDK unmute cannot override platform pause")
	sound.set_platform_paused(false)
	check(not sound._music_player.stream_paused, "Platform resume restores music")
	sound.set_music_volume(0)
	sound._apply_sdk_sound({"musicMuted": false, "sfxMuted": false})
	check(sound._music_player.stream_paused, "SDK unmute respects zero volume")
	check(not AudioServer.is_bus_mute(0), "SDK sound bridge leaves Master untouched")
	sound.set_volume(0.6)
	sound.set_sfx_enabled(false)
	check(not sound.sfx_enabled and is_equal_approx(sound.volume, 0.6), "SFX mute preserves slider volume")
	check(AudioServer.is_bus_mute(sound._sfx_bus), "SFX checkbox mutes its bus")
	sound.set_sfx_enabled(true)
	check(sound.sfx_enabled and not AudioServer.is_bus_mute(sound._sfx_bus), "SFX checkbox restores bus")
	var saved := ConfigFile.new()
	saved.load(sound.settings_path)
	check(bool(saved.get_value("sound", "enabled", false)), "SFX enabled preference persists")
	sound.free()
	DirAccess.remove_absolute("user://test_gamepush_sound.cfg")
	print("GamePush sound checks: ", failures, " failures")
	quit(1 if failures else 0)
