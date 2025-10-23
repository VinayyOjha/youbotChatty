# fetch_transcript.py
from youtube_transcript_api import YouTubeTranscriptApi
import re

def fetch_and_clean_transcript(video_id: str, output_file: str = "transcript.txt") -> str:
    """
    Fetches transcript from YouTube and saves cleaned version to a text file.
    Returns the full transcript as a string.
    """
    ytt_api = YouTubeTranscriptApi()
    try:
        transcript_data = ytt_api.fetch(video_id, languages=("en", "hi"))
    except Exception as e:
        print(f"Error fetching transcript: {e}")
        return ""

    full_text = ""
    with open(output_file, 'w', encoding='utf-8') as file:
        for snippet in transcript_data:
            # Clean text: remove weird characters but keep normal punctuation
            cleaned = re.sub(r'[^\w\s.,!?\'"-]', '', snippet.text)
            file.write(cleaned + "\n")
            full_text += cleaned + " "

    print(f"✅ Transcript saved to {output_file}")
    return full_text.strip()


if __name__ == "__main__":
    video_id = "ED2H_y6dmC8"  # Replace with your video ID
    fetch_and_clean_transcript(video_id)


# from youtube_transcript_api import YouTubeTranscriptApi
# import re

# video_id = "JQbjS0_ZfJ0"
# ytt_api = YouTubeTranscriptApi()
# fetched_transcript = ytt_api.fetch(video_id)

# # is iterable
# with open('transcript.txt', 'w', encoding='utf-8') as file:
#     for snippet in fetched_transcript:
#         cleaned = re.sub(r'[^\w\s.,!?\'"-]', '', snippet.text)
#         print("fetch complete")
#         file.write(cleaned + '\n')

