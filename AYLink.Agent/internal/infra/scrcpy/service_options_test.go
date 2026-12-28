package scrcpy

import (
	"slices"
	"strings"
	"testing"

	domainscrcpy "aylink-agent/internal/domain/scrcpy"
)

func TestServerOptionsMapActiveSourcesAndCodecOptions(t *testing.T) {
	config := domainscrcpy.SessionConfig{
		Video: true, Audio: true, AudioDup: true, CodecOptions: "priority=0",
		CameraID: "2", CameraFacing: "front", CameraSize: "720x1280", CameraFps: "60", CameraHighSpeed: true,
	}
	args := newServerOptionsFromConfig("4.1", 1, config).Args()
	if !slices.Contains(args, "audio_source=playback") || !slices.Contains(args, "audio_dup=true") ||
		!slices.Contains(args, "video_codec_options=priority=0") || strings.Contains(strings.Join(args, " "), "camera_") {
		t.Fatalf("invalid display options: %v", args)
	}

	config.VideoSource = "camera"
	config.AudioSource = "mic"
	args = newServerOptionsFromConfig("4.1", 1, config).Args()
	if !slices.Contains(args, "audio_source=mic") || !slices.Contains(args, "audio_dup=false") ||
		!slices.Contains(args, "camera_id=2") || slices.Contains(args, "camera_facing=front") ||
		!slices.Contains(args, "camera_high_speed=true") || !slices.Contains(args, "camera_fps=60") {
		t.Fatalf("invalid camera options: %v", args)
	}

	config.CameraID = ""
	args = newServerOptionsFromConfig("4.1", 1, config).Args()
	if !slices.Contains(args, "camera_facing=front") {
		t.Fatalf("missing camera facing: %v", args)
	}

	config.Video = false
	args = newServerOptionsFromConfig("4.1", 1, config).Args()
	if !slices.Contains(args, "audio_codec_options=priority=0") || slices.Contains(args, "video_codec_options=priority=0") {
		t.Fatalf("invalid audio-only options: %v", args)
	}

	config.AudioCodec = "raw"
	args = newServerOptionsFromConfig("4.1", 1, config).Args()
	if strings.Contains(strings.Join(args, " "), "codec_options=") {
		t.Fatalf("unexpected PCM options: %v", args)
	}
}

func TestEncoderOptionsAndAudioPreference(t *testing.T) {
	options := parseEncoders(`--video-codec=h264 --video-encoder=avc (hw)
    --audio-codec=opus --audio-encoder=first
    --audio-codec=opus --audio-encoder=second
    --audio-codec=opus --audio-encoder=first
    --audio-codec=aac --audio-encoder=aac
    --video-encoder=legacy`)
	if len(options) != 5 || options[0].Type != "video" || options[0].Codec != "h264" || options[4].Encoder != "legacy" {
		t.Fatalf("unexpected encoder options: %+v", options)
	}

	for _, tc := range []struct{ selected, expected string }{
		{" second ", "second"}, {"", "first"}, {"aac", "first"}, {"unknown", "first"}, {"avc", "first"},
	} {
		config := domainscrcpy.SessionConfig{AudioEncoder: tc.selected}
		selectBestAudioEncoder(&config, options)
		if config.AudioEncoder != tc.expected || config.AudioCodec != "opus" {
			t.Fatalf("selected %q: got %q (%s)", tc.selected, config.AudioEncoder, config.AudioCodec)
		}
	}

	config := domainscrcpy.SessionConfig{AudioEncoder: "aac"}
	selectBestAudioEncoder(&config, options[3:])
	if config.AudioCodec != "raw" || config.AudioEncoder != "" {
		t.Fatalf("expected raw without a compatible encoder, got %+v", config)
	}
}

func TestSanitizeVideoEncoderPreservesExplicitEncoder(t *testing.T) {
	config := domainscrcpy.SessionConfig{
		VideoCodec:   "h265",
		VideoEncoder: " OMX.qcom.video.encoder.avc ",
	}

	sanitizeVideoEncoder(&config)

	if config.VideoEncoder != "OMX.qcom.video.encoder.avc" {
		t.Fatalf("expected explicit video encoder to be preserved, got %q", config.VideoEncoder)
	}
}

func TestServerOptionsIncludeExplicitVideoEncoder(t *testing.T) {
	options := newServerOptionsFromConfig("test", 1, domainscrcpy.SessionConfig{
		VideoCodec:   "h265",
		VideoEncoder: "OMX.qcom.video.encoder.avc",
	})

	args := options.Args()
	for _, arg := range args {
		if arg == "video_encoder=OMX.qcom.video.encoder.avc" {
			return
		}
	}

	t.Fatalf("expected video_encoder argument, got %#v", args)
}
