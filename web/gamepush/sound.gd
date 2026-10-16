extends "res://scripts/ui/sound.gd"
## Selected only in the isolated GamePush export project.
var _sound_bridge: JavaScriptObject
var _sound_callback: JavaScriptObject
var _sfx_bus := -1
var _audio_debug := false
var _audio_debug_elapsed := 0.0

func _ready() -> void:
	super._ready()
	# add_bus() corrupts web Sample bus routing (godotengine/godot#119026).
	AudioServer.bus_count += 1
	_sfx_bus = AudioServer.bus_count - 1
	AudioServer.set_bus_name(_sfx_bus, "GamePushSFX")
	AudioServer.set_bus_send(_sfx_bus, "Master")
	for player in _players:
		player.bus = "GamePushSFX"
	if not OS.has_feature("web"): return
	_audio_debug = bool(JavaScriptBridge.eval("new URLSearchParams(location.search).has('audio_debug')"))
	_sound_bridge = JavaScriptBridge.get_interface("PairUpSound")
	if _sound_bridge == null: return
	_sound_callback = JavaScriptBridge.create_callback(func(args: Array):
		var state = JSON.parse_string(str(args[0]))
		if state is Dictionary: _apply_sdk_sound(state))
	_sound_bridge.subscribe(_sound_callback)

func _process(delta: float) -> void:
	if not _audio_debug: return
	_audio_debug_elapsed += delta
	if _audio_debug_elapsed < 2.0: return
	_audio_debug_elapsed = 0.0
	print("AUDIO_DEBUG ", JSON.stringify({
		"driver": AudioServer.get_driver_name(), "master_mute": AudioServer.is_bus_mute(0),
		"master_peak": AudioServer.get_bus_peak_volume_left_db(0, 0),
		"sfx_mute": AudioServer.is_bus_mute(_sfx_bus), "sfx_peak": AudioServer.get_bus_peak_volume_left_db(_sfx_bus, 0),
		"music_enabled": music_enabled, "music_volume": music_volume, "sfx_volume": volume,
		"interacted": _interacted, "platform_paused": _platform_paused, "unfocused": _unfocused,
		"playing": _music_player.playing, "stream_paused": _music_player.stream_paused,
		"position": _music_player.get_playback_position(), "gain": _music_gain, "loading": _music_loading,
		"track": _music_track, "presentation_busy": presentation_busy
	}))

func _apply_sdk_sound(state: Dictionary) -> void:
	# SDK owns enabled/muted state; local sliders still control volume. Never
	# persist temporary SDK pauses to audio.cfg or alter the platform's Master mute.
	music_enabled = not bool(state.get("musicMuted", false))
	_sync_music_pause()
	var muted := bool(state.get("sfxMuted", false))
	sfx_enabled = not muted
	AudioServer.set_bus_mute(_sfx_bus, muted)
	if muted:
		for player in _players: player.stop()

func set_music_enabled(value: bool) -> void:
	super.set_music_enabled(value)
	if _sound_bridge != null: _sound_bridge.setMusicEnabled(value)

func set_sfx_enabled(value: bool) -> void:
	super.set_sfx_enabled(value)
	AudioServer.set_bus_mute(_sfx_bus, not value)
	if _sound_bridge != null: _sound_bridge.setSFXEnabled(value)
